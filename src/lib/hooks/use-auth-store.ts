import { create } from 'zustand';
import type { User } from '@/types';
import { authApi, usersApi } from '@/lib/api/services';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/utils/storage';
import { clearUserSettings } from '@/lib/utils/settings-storage';

const TOKEN_KEY = 'hamplard_token';
const ADDRESS_KEY = 'hamplard_address';
const REMEMBER_KEY = 'hamplard_remember';

/**
 * Reads the `exp` claim (ms since epoch) from a JWT access token.
 * Returns null for opaque tokens or malformed values.
 */
export function getTokenExpiry(token: string | null): number | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '=',
    );
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

function persistSession(address: string, token: string, rememberMe: boolean) {
  if (typeof window === 'undefined') return;
  setStorageItem(TOKEN_KEY, token);
  setStorageItem(ADDRESS_KEY, address);
  setStorageItem(REMEMBER_KEY, rememberMe ? 'true' : 'false');
  const maxAge = rememberMe ? 30 * 24 * 3600 : 24 * 3600;
  document.cookie = `hamplard_token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function clearSession() {
  if (typeof window === 'undefined') return;
  removeStorageItem(TOKEN_KEY);
  removeStorageItem(ADDRESS_KEY);
  removeStorageItem(REMEMBER_KEY);
  clearUserSettings();
  document.cookie = 'hamplard_token=; path=/; max-age=0';
}

interface AuthState {
  address:     string | null;
  token:       string | null;
  tokenExpiresAt: number | null;
  rememberMe:  boolean;
  user:        User | null;
  isConnected: boolean;
  isHydrating: boolean;
  setAuth:     (address: string, token: string, user: User, rememberMe?: boolean) => void;
  setAddress:  (address: string) => void;
  updateUser:  (patch: Partial<User>) => void;
  deleteAccount: (password: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout:      () => void;
  rehydrate:   () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  address: null, token: null, tokenExpiresAt: null, rememberMe: false,
  user: null, isConnected: false, isHydrating: false,

  setAuth: (address, token, user, rememberMe = false) => {
    persistSession(address, token, rememberMe);
    set({
      address,
      token,
      tokenExpiresAt: getTokenExpiry(token),
      rememberMe,
      user,
      isConnected: true,
    });
  },

  setAddress: (address) => set({ address, isConnected: true }),

  updateUser: (patch) =>
    set((state) => ({ user: state.user ? { ...state.user, ...patch } : state.user })),

  deleteAccount: async (password) => {
    await usersApi.deleteAccount(password);
    clearSession();
    set({
      address: null,
      token: null,
      tokenExpiresAt: null,
      rememberMe: false,
      user: null,
      isConnected: false,
    });
  },

  refreshSession: async () => {
    const { address, rememberMe, user } = get();
    if (!address) throw new Error('No active session');
    const refreshed = await authApi.refreshToken();
    const nextToken = refreshed?.accessToken;
    if (!nextToken) throw new Error('No access token returned');
    persistSession(address, nextToken, rememberMe);
    set({
      token: nextToken,
      tokenExpiresAt: getTokenExpiry(nextToken),
      user: refreshed.user ?? user,
      isConnected: true,
    });
  },

  logout: () => {
    clearSession();
    set({
      address: null,
      token: null,
      tokenExpiresAt: null,
      rememberMe: false,
      user: null,
      isConnected: false,
    });
  },

  rehydrate: async () => {
    if (typeof window === 'undefined') return;

    const token   = getStorageItem(TOKEN_KEY);
    const address = getStorageItem(ADDRESS_KEY);

    if (!token || !address) return;

    const rememberMe = getStorageItem(REMEMBER_KEY) === 'true';

    // Optimistically restore connection state so the UI can gate on isHydrating.
    set({
      token,
      address,
      tokenExpiresAt: getTokenExpiry(token),
      rememberMe,
      isConnected: true,
      isHydrating: true,
    });

    try {
      const user = await usersApi.getMe();
      set({ user, isHydrating: false });
    } catch (err: unknown) {
      // 401 means the token is expired — clear the session.
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        clearSession();
        set({
          address: null,
          token: null,
          tokenExpiresAt: null,
          rememberMe: false,
          user: null,
          isConnected: false,
          isHydrating: false,
        });
      } else {
        // Network error or other transient failure — keep the token, don't block the UI.
        set({ isHydrating: false });
      }
    }
  },
}));

/**
 * Returns the current session token, or null when signed out.
 *
 * Prefers the in-memory value and falls back to the persisted copy so
 * requests made before `rehydrate()` finishes are still authenticated.
 */
export function getAuthToken(): string | null {
  return useAuthStore.getState().token ?? readStoredSession().token;
}
