const SETTINGS_PREFIX = 'settings_';
const LEGACY_KEYS = [
  'settings_emailUpdates',
  'settings_courseUpdates',
  'settings_securityAlerts',
] as const;

export type NotificationSettingKey = 'emailUpdates' | 'courseUpdates' | 'securityAlerts';

export function getSettingStorageKey(userId: string, key: NotificationSettingKey): string {
  return `${SETTINGS_PREFIX}${userId}_${key}`;
}

export function readUserSetting(
  userId: string | null | undefined,
  key: NotificationSettingKey,
): boolean | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const value = localStorage.getItem(getSettingStorageKey(userId, key));
    return value === null ? null : value === 'true';
  } catch {
    return null;
  }
}

export function writeUserSetting(
  userId: string | null | undefined,
  key: NotificationSettingKey,
  value: boolean,
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(getSettingStorageKey(userId, key), String(value));
  } catch {
    // Ignore storage quota or restricted-mode failures
  }
}

export function clearUserSettings(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    for (const legacyKey of LEGACY_KEYS) {
      localStorage.removeItem(legacyKey);
    }

    if (userId) {
      localStorage.removeItem(getSettingStorageKey(userId, 'emailUpdates'));
      localStorage.removeItem(getSettingStorageKey(userId, 'courseUpdates'));
      localStorage.removeItem(getSettingStorageKey(userId, 'securityAlerts'));
      return;
    }

    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SETTINGS_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}
