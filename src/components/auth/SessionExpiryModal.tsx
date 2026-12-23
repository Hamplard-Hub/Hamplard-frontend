'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/lib/hooks/use-auth-store';

/** Show the warning this long before the token expires. */
export const SESSION_WARNING_WINDOW_MS = 2 * 60 * 1000;
const TICK_MS = 1000;

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function SessionExpiryModal() {
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const tokenExpiresAt = useAuthStore((state) => state.tokenExpiresAt);
  const isConnected = useAuthStore((state) => state.isConnected);
  const refreshSession = useAuthStore((state) => state.refreshSession);
  const logout = useAuthStore((state) => state.logout);

  const [now, setNow] = useState(() => Date.now());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expiredRef = useRef(false);
  const signingOutRef = useRef(false);

  const hasSession = isConnected && Boolean(token) && tokenExpiresAt !== null;
  const remainingMs = tokenExpiresAt !== null ? tokenExpiresAt - now : 0;

  // Tick once per second while a session with a known expiry is active.
  useEffect(() => {
    if (!hasSession) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(interval);
  }, [hasSession, tokenExpiresAt]);

  // Reset one-shot guards whenever a new token is issued.
  useEffect(() => {
    expiredRef.current = false;
    signingOutRef.current = false;
  }, [token]);

  const signOut = useCallback(() => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    logout();
    router.replace('/login');
  }, [logout, router]);

  // When the token actually expires, clear the session and send the user to login.
  useEffect(() => {
    if (!hasSession || remainingMs > 0) return;
    if (expiredRef.current) return;
    expiredRef.current = true;

    const currentPath =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}${window.location.hash}`
        : '/';
    logout();
    const callback =
      currentPath.startsWith('/') && currentPath !== '/login'
        ? `?callbackUrl=${encodeURIComponent(currentPath)}`
        : '';
    router.replace(`/login${callback}`);
  }, [hasSession, logout, remainingMs, router]);

  const isVisible =
    hasSession && remainingMs > 0 && remainingMs <= SESSION_WARNING_WINDOW_MS;

  if (!isVisible) return null;

  const handleStaySignedIn = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setError(null);
    try {
      await refreshSession();
    } catch {
      setError('We could not refresh your session. Please sign in again.');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/70 px-4 py-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-expiry-title"
        aria-describedby="session-expiry-description"
        className="relative w-full max-w-md rounded-3xl border border-amber-100 bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-5 flex items-start gap-3 pr-4">
          <div className="mt-0.5 rounded-full bg-amber-50 p-2 text-amber-600">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-600">
              Session expiring
            </p>
            <h2
              id="session-expiry-title"
              className="mt-1 font-display text-2xl font-semibold text-ink-900"
            >
              Your session is about to expire
            </h2>
          </div>
        </div>

        <p id="session-expiry-description" className="text-sm leading-6 text-ink-600">
          Your session will end in{' '}
          <span className="font-semibold text-ink-900" aria-live="polite">
            {formatRemaining(remainingMs)}
          </span>
          . Stay signed in to keep your work and continue without losing progress.
        </p>

        {error && (
          <p
            className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={signOut}
            disabled={isRefreshing}
            className="btn-secondary disabled:cursor-not-allowed disabled:opacity-60"
          >
            Sign out
          </button>
          <button
            type="button"
            onClick={handleStaySignedIn}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRefreshing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isRefreshing ? 'Refreshing…' : 'Stay signed in'}
          </button>
        </div>
      </div>
    </div>
  );
}
