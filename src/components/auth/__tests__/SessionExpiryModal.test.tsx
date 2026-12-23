import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

vi.mock('@/lib/api/services', () => ({
  authApi: {
    refreshToken: vi.fn(),
  },
  usersApi: {
    getMe: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

import SessionExpiryModal from '../SessionExpiryModal';
import { getTokenExpiry, useAuthStore } from '@/lib/hooks/use-auth-store';
import { authApi } from '@/lib/api/services';

function encodeSegment(value: unknown): string {
  return btoa(JSON.stringify(value))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function makeJwt(expMs: number): string {
  return `${encodeSegment({ alg: 'none' })}.${encodeSegment({ exp: Math.floor(expMs / 1000) })}.signature`;
}

function setSession(expMs: number) {
  const token = makeJwt(expMs);
  localStorage.setItem('hamplard_token', token);
  localStorage.setItem('hamplard_address', 'GAABC');
  useAuthStore.setState({
    address: 'GAABC',
    token,
    tokenExpiresAt: getTokenExpiry(token),
    user: null,
    isConnected: true,
    isHydrating: false,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAuthStore.setState({
    address: null,
    token: null,
    tokenExpiresAt: null,
    rememberMe: false,
    user: null,
    isConnected: false,
    isHydrating: false,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SessionExpiryModal', () => {
  it('shows the warning when the session expires within 2 minutes', () => {
    setSession(Date.now() + 90 * 1000);

    render(<SessionExpiryModal />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/about to expire/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /stay signed in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('does not show the warning when the session expires later than 2 minutes', () => {
    setSession(Date.now() + 10 * 60 * 1000);

    render(<SessionExpiryModal />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refreshes the token when Stay signed in is clicked', async () => {
    setSession(Date.now() + 90 * 1000);
    const freshToken = makeJwt(Date.now() + 60 * 60 * 1000);
    vi.mocked(authApi.refreshToken).mockResolvedValueOnce({ accessToken: freshToken });

    render(<SessionExpiryModal />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /stay signed in/i }));
    });

    expect(authApi.refreshToken).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().token).toBe(freshToken);
    expect(localStorage.getItem('hamplard_token')).toBe(freshToken);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows an error and keeps the modal if the refresh fails', async () => {
    setSession(Date.now() + 90 * 1000);
    vi.mocked(authApi.refreshToken).mockRejectedValueOnce(new Error('Network Error'));

    render(<SessionExpiryModal />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /stay signed in/i }));
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/could not refresh/i);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useAuthStore.getState().token).not.toBeNull();
  });

  it('logs out and redirects to login when Sign out is clicked', () => {
    setSession(Date.now() + 90 * 1000);

    render(<SessionExpiryModal />);
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    expect(useAuthStore.getState().token).toBeNull();
    expect(localStorage.getItem('hamplard_token')).toBeNull();
    expect(replace).toHaveBeenCalledWith('/login');
  });
});
