import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => revalidatePath(p) }));

import { POST } from './route';

const SECRET = 'test-revalidation-secret';

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest('http://localhost/api/revalidate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('POST /api/revalidate', () => {
  beforeEach(() => {
    vi.stubEnv('REVALIDATION_SECRET', SECRET);
    revalidatePath.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('accepts the secret in an Authorization header', async () => {
    const res = await POST(request({ path: '/courses/course_123' }, { authorization: `Bearer ${SECRET}` }));
    expect(res.status).toBe(200);
    expect(revalidatePath).toHaveBeenCalledWith('/courses/course_123');
  });

  it('still accepts the secret in the body', async () => {
    const res = await POST(request({ path: '/categories/tailoring', secret: SECRET }));
    expect(res.status).toBe(200);
  });

  it.each([
    ['a wrong secret', { path: '/courses/x', secret: 'nope' }],
    ['a secret of a different length', { path: '/courses/x', secret: `${SECRET}x` }],
    ['no secret', { path: '/courses/x' }],
    ['a non-string secret', { path: '/courses/x', secret: 123 }],
  ])('refuses %s with 401', async (_label, body) => {
    const res = await POST(request(body));
    expect(res.status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each(['/', '/admin', '/courses', '/coursesX/a', '/courses/../admin', '//evil.example/x', 'courses/x'])(
    'refuses the path %s with 400',
    async (path) => {
      const res = await POST(request({ path, secret: SECRET }));
      expect(res.status).toBe(400);
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each(['/courses/course_123', '/categories/tailoring', '/instructors/jane'])(
    'revalidates the allowed path %s',
    async (path) => {
      const res = await POST(request({ path, secret: SECRET }));
      expect(res.status).toBe(200);
      expect(revalidatePath).toHaveBeenCalledWith(path);
    },
  );
});
