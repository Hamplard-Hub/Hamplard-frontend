import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/msw/server';
import { getApiUrl } from '@/lib/api/config';

import { useAuthStore } from './use-auth-store';
import type { User } from '@/types';

const apiUrl = getApiUrl().replace(/\/+$/, '');

const mockUser: User = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  stellarAddress: 'GAABC',
  avatarUrl: null,
  bio: null,
  role: 'STUDENT',
  isVerified: true,
  createdAt: '2024-01-01T00:00:00Z',
};

function resetStore() {
  useAuthStore.setState({
    address: null,
    token: null,
    user: null,
    isConnected: false,
    isHydrating: false,
  });
}

function setLocalStorage(token: string | null, address: string | null) {
  if (token) localStorage.setItem('hamplard_token', token);
  else localStorage.removeItem('hamplard_token');

  if (address) localStorage.setItem('hamplard_address', address);
  else localStorage.removeItem('hamplard_address');
}

beforeEach(() => {
  resetStore();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('rehydrate', () => {
  it('does nothing when localStorage has no token', async () => {
    setLocalStorage(null, null);

    await act(async () => {
      await useAuthStore.getState().rehydrate();
    });

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.isConnected).toBe(false);
    expect(state.isHydrating).toBe(false);
  });

  it('fetches the user and stores it when a valid token exists', async () => {
    setLocalStorage('valid-token', 'GAABC');
    server.use(
      http.get(`${apiUrl}/users/me`, () =>
        HttpResponse.json({ success: true, data: mockUser }),
      ),
    );

    await act(async () => {
      await useAuthStore.getState().rehydrate();
    });

    const state = useAuthStore.getState();
    expect(state.user).toEqual(mockUser);
    expect(state.isConnected).toBe(true);
    expect(state.isHydrating).toBe(false);
  });

  it('sets isHydrating to true during the fetch and false after', async () => {
    setLocalStorage('valid-token', 'GAABC');

    let hydrateDuringFetch = false;
    server.use(
      http.get(`${apiUrl}/users/me`, () => {
        hydrateDuringFetch = useAuthStore.getState().isHydrating;
        return HttpResponse.json({ success: true, data: mockUser });
      }),
    );

    await act(async () => {
      await useAuthStore.getState().rehydrate();
    });

    expect(hydrateDuringFetch).toBe(true);
    expect(useAuthStore.getState().isHydrating).toBe(false);
  });

  it('calls logout and clears storage when getMe returns 401', async () => {
    setLocalStorage('expired-token', 'GAABC');
    window.history.replaceState({}, '', '/login');
    server.use(
      http.get(`${apiUrl}/users/me`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    );

    await act(async () => {
      await useAuthStore.getState().rehydrate();
    });

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isConnected).toBe(false);
    expect(state.isHydrating).toBe(false);
    expect(localStorage.getItem('hamplard_token')).toBeNull();
    expect(localStorage.getItem('hamplard_address')).toBeNull();
  });

  it('keeps the token on a server error (non-401)', async () => {
    setLocalStorage('valid-token', 'GAABC');
    server.use(
      http.get(`${apiUrl}/users/me`, () =>
        HttpResponse.json({ message: 'Server error' }, { status: 500 }),
      ),
    );

    await act(async () => {
      await useAuthStore.getState().rehydrate();
    });

    const state = useAuthStore.getState();
    // Token kept; user remains null but we don't log out.
    expect(state.token).toBe('valid-token');
    expect(state.isConnected).toBe(true);
    expect(state.isHydrating).toBe(false);
  });
});

describe('setAuth with unavailable storage', () => {
  it('still logs in when localStorage.setItem throws (Safari private mode / quota)', () => {
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('QuotaExceededError');
      });

    try {
      expect(() =>
        act(() => {
          useAuthStore.getState().setAuth('GAABC', 'valid-token', mockUser);
        }),
      ).not.toThrow();

      const state = useAuthStore.getState();
      expect(state.address).toBe('GAABC');
      expect(state.token).toBe('valid-token');
      expect(state.user).toEqual(mockUser);
      expect(state.isConnected).toBe(true);
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('still logs out when localStorage.removeItem throws', () => {
    act(() => {
      useAuthStore.getState().setAuth('GAABC', 'valid-token', mockUser);
    });

    const removeItemSpy = vi
      .spyOn(Storage.prototype, 'removeItem')
      .mockImplementation(() => {
        throw new DOMException('SecurityError');
      });

    try {
      expect(() =>
        act(() => {
          useAuthStore.getState().logout();
        }),
      ).not.toThrow();

      const state = useAuthStore.getState();
      expect(state.address).toBeNull();
      expect(state.token).toBeNull();
      expect(state.isConnected).toBe(false);
    } finally {
      removeItemSpy.mockRestore();
    }
  });
});
