/**
 * Safe localStorage helpers.
 *
 * `localStorage` throws in Safari private mode, when storage is full, or
 * when cookies/site data are blocked — and merely accessing it can throw in
 * some environments. Persistence here is best-effort: a storage failure must
 * never abort the action that triggered it (e.g. login in `setAuth`), so
 * every helper swallows storage errors and reads fall back instead.
 */

const isBrowser = () => typeof window !== "undefined";

/** Read a raw string value, or `null` when absent/unavailable. */
export function getStorageItem(key: string): string | null {
  if (!isBrowser()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Write a raw string value; silently no-ops when storage is unavailable. */
export function setStorageItem(key: string, value: string): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is best-effort (private mode, quota, blocked cookies).
  }
}

/** Remove a value; silently no-ops when storage is unavailable. */
export function removeStorageItem(key: string): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is best-effort (private mode, quota, blocked cookies).
  }
}

/** Read and JSON-parse a value, returning `fallback` when absent/invalid. */
export function readStorage<T>(key: string, fallback: T): T {
  const raw = getStorageItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** JSON-stringify and write a value; silently no-ops when unavailable. */
export function writeStorage(key: string, value: unknown): void {
  try {
    setStorageItem(key, JSON.stringify(value));
  } catch {
    // Unserialisable value — persistence is best-effort.
  }
}
