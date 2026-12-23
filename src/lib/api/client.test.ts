import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { apiClient } from './client';

vi.mock('@/lib/hooks/use-auth-store', () => ({
  useAuthStore: { getState: () => ({ logout: vi.fn() }) },
}));

/** Outcome of one simulated request: an HTTP status, or `null` for a network timeout. */
type Outcome = number | null;

/**
 * Replace the network layer with a fake adapter. Each call consumes the next
 * outcome; the last one repeats once the list runs out.
 */
function mockAdapter(...outcomes: Outcome[]) {
  // The interceptor mutates a failed request's config before retrying it, so
  // record the retry header as it was when each attempt was sent.
  const retryCounts: unknown[] = [];
  const adapter = vi.fn(async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    retryCounts.push(config.headers['X-Retry-Count']);
    const outcome = outcomes[Math.min(adapter.mock.calls.length - 1, outcomes.length - 1)];
    if (outcome === null) {
      throw new AxiosError('timeout of 20000ms exceeded', 'ECONNABORTED', config);
    }
    const response: AxiosResponse = {
      status: outcome,
      statusText: '',
      data: {},
      headers: {},
      config,
    };
    if (outcome >= 200 && outcome < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${outcome}`,
      AxiosError.ERR_BAD_RESPONSE,
      config,
      null,
      response,
    );
  });
  apiClient.defaults.adapter = adapter;
  return Object.assign(adapter, { retryCounts });
}

/** Run the request to completion, flushing every back-off timer. */
async function settle<T>(request: Promise<T>) {
  const result = request.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await vi.runAllTimersAsync();
  return result;
}

describe('API Client - Retry Logic', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    apiClient.defaults.adapter = originalAdapter;
  });

  describe('network timeouts (no response)', () => {
    it('retries GET requests up to 3 times', async () => {
      const adapter = mockAdapter(null);

      const result = await settle(apiClient.get('/courses'));

      expect(result.ok).toBe(false);
      expect(adapter).toHaveBeenCalledTimes(4);
    });

    it('retries HEAD and OPTIONS requests', async () => {
      const head = mockAdapter(null, 200);
      expect((await settle(apiClient.head('/courses'))).ok).toBe(true);
      expect(head).toHaveBeenCalledTimes(2);

      const options = mockAdapter(null, 200);
      expect((await settle(apiClient.options('/courses'))).ok).toBe(true);
      expect(options).toHaveBeenCalledTimes(2);
    });

    it.each(['post', 'put', 'patch', 'delete'] as const)(
      'does not retry %s without an Idempotency-Key',
      async (method) => {
        const adapter = mockAdapter(null);

        const result = await settle(apiClient.request({ method, url: '/orders' }));

        expect(result.ok).toBe(false);
        expect(adapter).toHaveBeenCalledTimes(1);
      },
    );

    it('retries POST when an Idempotency-Key header is present', async () => {
      const adapter = mockAdapter(null, 201);

      const result = await settle(
        apiClient.post('/orders', {}, { headers: { 'Idempotency-Key': 'unique-key-123' } }),
      );

      expect(result.ok).toBe(true);
      expect(adapter).toHaveBeenCalledTimes(2);
      expect(adapter.mock.calls[1][0].headers['Idempotency-Key']).toBe('unique-key-123');
    });
  });

  describe('HTTP error statuses', () => {
    it.each([400, 401, 403, 404, 500])('does not retry a GET that fails with %i', async (status) => {
      const adapter = mockAdapter(status);

      const result = await settle(apiClient.get('/courses'));

      expect(result.ok).toBe(false);
      expect(adapter).toHaveBeenCalledTimes(1);
    });

    it.each([429, 503])('retries a GET that fails with %i until it succeeds', async (status) => {
      const adapter = mockAdapter(status, 200);

      const result = await settle(apiClient.get('/courses'));

      expect(result.ok).toBe(true);
      expect(adapter).toHaveBeenCalledTimes(2);
    });

    it.each([429, 503])('does not retry a POST that fails with %i', async (status) => {
      const adapter = mockAdapter(status);

      const result = await settle(apiClient.post('/orders', {}));

      expect(result.ok).toBe(false);
      expect(adapter).toHaveBeenCalledTimes(1);
    });

    it('does not retry a POST that fails with 400', async () => {
      const adapter = mockAdapter(400);

      const result = await settle(apiClient.post('/orders', {}));

      expect(result.ok).toBe(false);
      expect(adapter).toHaveBeenCalledTimes(1);
    });

    it('gives up after 3 retries and rejects with the last error', async () => {
      const adapter = mockAdapter(503);

      const result = await settle(apiClient.get('/courses'));

      expect(adapter).toHaveBeenCalledTimes(4);
      expect(result.ok).toBe(false);
      expect(!result.ok && (result.error as AxiosError).response?.status).toBe(503);
    });
  });

  describe('back-off', () => {
    it('waits 1 s, 2 s, then 4 s between attempts', async () => {
      const adapter = mockAdapter(503);
      const request = apiClient.get('/courses').catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(0);
      expect(adapter).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(999);
      expect(adapter).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(adapter).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(1999);
      expect(adapter).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(adapter).toHaveBeenCalledTimes(3);

      await vi.advanceTimersByTimeAsync(3999);
      expect(adapter).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(1);
      expect(adapter).toHaveBeenCalledTimes(4);

      await request;
    });

    it('tags each retry with an X-Retry-Count header', async () => {
      const adapter = mockAdapter(503, 503, 200);

      await settle(apiClient.get('/courses'));

      expect(adapter.retryCounts).toEqual([undefined, '1', '2']);
    });
  });
});
