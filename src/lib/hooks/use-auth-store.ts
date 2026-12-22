import { create } from 'zustand';
import type { User } from '@/types';
import { usersApi } from '@/lib/api/services';

interface AuthState {
  address:     string | null;
  token:       string | null;
  user:        User | null;
  isConnected: boolean;
  isHydrating: boolean;
  setAuth:     (address: string, token: string, user: User, rememberMe?: boolean) => void;
  setAddress:  (address: string) => void;
  updateUser:  (patch: Partial<User>) => void;
  deleteAccount: (password: string) => Promise<void>;
  logout:      () => void;
  rehydrate:   () => Promise<void>;
}

// ─── Token storage ─────────────────────────────────────────────────────────
// The auth store is the only module allowed to read or write the session
// token. Everything else must go through `getAuthToken()` so logout and
// expiry handling stay consistent.
//
// TODO(auth): move to an httpOnly cookie set by the backend (with CSRF
// protection) once the backend supports it, and drop the client-side copies.

const TOKEN_KEY = 'hamplard_token';
const ADDRESS_KEY = 'hamplard_address';

function persistSession(token: string, address: string, maxAge: number) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ADDRESS_KEY, address);
  document.cookie = `${TOKEN_KEY}=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

/** Remove every client-side copy of the session (localStorage + cookie). */
function clearStoredSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ADDRESS_KEY);
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0`;
}

function readStoredSession(): { token: string | null; address: string | null } {
  if (typeof window === 'undefined') return { token: null, address: null };
  return {
    token: localStorage.getItem(TOKEN_KEY),
    address: localStorage.getItem(ADDRESS_KEY),
  };
}

export const useAuthStore = create<AuthState>((set) => ({
  address: null, token: null, user: null, isConnected: false, isHydrating: false,

  setAuth: (address, token, user, rememberMe = false) => {
    const maxAge = rememberMe ? 30 * 24 * 3600 : 24 * 3600;
    persistSession(token, address, maxAge);
    set({ address, token, user, isConnected: true });
  },

  setAddress: (address) => set({ address, isConnected: true }),

  updateUser: (patch) =>
    set((state) => ({ user: state.user ? { ...state.user, ...patch } : state.user })),

  deleteAccount: async (password) => {
    await usersApi.deleteAccount(password);
    clearStoredSession();
    set({ address: null, token: null, user: null, isConnected: false });
  },

  logout: () => {
    clearStoredSession();
    set({ address: null, token: null, user: null, isConnected: false });
  },

  rehydrate: async () => {
    if (typeof window === 'undefined') return;

    const { token, address } = readStoredSession();

    if (!token || !address) return;

    // Optimistically restore connection state so the UI can gate on isHydrating.
    set({ token, address, isConnected: true, isHydrating: true });

    try {
      const user = await usersApi.getMe();
      set({ user, isHydrating: false });
    } catch (err: unknown) {
      // 401 means the token is expired — clear the session.
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        clearStoredSession();
        set({ address: null, token: null, user: null, isConnected: false, isHydrating: false });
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
