import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getTwoFactorStatus, requestDataExport, replace } = vi.hoisted(() => ({
  getTwoFactorStatus: vi.fn(),
  requestDataExport: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

vi.mock('@/lib/api/services', () => ({
  twoFactorApi: {
    getStatus: getTwoFactorStatus,
    setupInitiate: vi.fn(),
    setupVerify: vi.fn(),
    disable: vi.fn(),
  },
  usersApi: {
    requestDataExport,
    deleteAccount: vi.fn(),
  },
}));

import SettingsPage from '../page';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { useAuthStore } from '@/lib/hooks/use-auth-store';
import { getSettingStorageKey } from '@/lib/utils/settings-storage';

const renderPage = async () => {
  const result = render(
    <ToastProvider>
      <SettingsPage />
    </ToastProvider>,
  );
  // Wait for the async 2FA status request so no state update leaks past a test.
  await screen.findByRole('button', { name: /enable two-factor authentication/i });
  return result;
};

const switchFor = (name: RegExp) => screen.getByRole('switch', { name });
const exportSection = () => screen.getByRole('heading', { name: /your data/i }).closest('section') as HTMLElement;

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      address: 'GUSER1',
      token: 'token-1',
      tokenExpiresAt: null,
      rememberMe: false,
      user: { id: 'user-1', name: 'Alice', email: 'alice@example.com' } as never,
      isConnected: true,
      isHydrating: false,
    });
    document.documentElement.classList.remove('reduce-motion');
    document.documentElement.removeAttribute('data-reduce-motion');
    getTwoFactorStatus.mockReset().mockResolvedValue({ enabled: false });
    requestDataExport.mockReset().mockResolvedValue({
      message: 'Your data export is being prepared.',
    });
    replace.mockReset();
  });

  describe('notification preferences', () => {
    it('defaults notification switches to on when no preferences are stored', async () => {
      await renderPage();

      expect(switchFor(/email updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/course updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/security alerts/i)).toHaveAttribute('aria-checked', 'true');
    });

    it('restores saved notification preferences scoped to the signed-in user', async () => {
      localStorage.setItem(getSettingStorageKey('user-1', 'emailUpdates'), 'false');
      localStorage.setItem(getSettingStorageKey('user-1', 'courseUpdates'), 'true');
      localStorage.setItem(getSettingStorageKey('user-1', 'securityAlerts'), 'false');

      await renderPage();

      expect(switchFor(/email updates/i)).toHaveAttribute('aria-checked', 'false');
      expect(switchFor(/course updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/security alerts/i)).toHaveAttribute('aria-checked', 'false');
    });

    it('does not leak another account’s cached preferences and clears cached settings on logout', async () => {
      localStorage.setItem(getSettingStorageKey('user-1', 'emailUpdates'), 'false');
      localStorage.setItem(getSettingStorageKey('user-1', 'securityAlerts'), 'false');
      localStorage.setItem('settings_emailUpdates', 'false');

      useAuthStore.setState({
        address: 'GUSER2',
        user: { id: 'user-2', name: 'Bob', email: 'bob@example.com' } as never,
      });

      await renderPage();

      expect(switchFor(/email updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/course updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/security alerts/i)).toHaveAttribute('aria-checked', 'true');

      useAuthStore.getState().logout();

      expect(localStorage.getItem(getSettingStorageKey('user-1', 'emailUpdates'))).toBeNull();
      expect(localStorage.getItem(getSettingStorageKey('user-1', 'securityAlerts'))).toBeNull();
      expect(localStorage.getItem('settings_emailUpdates')).toBeNull();
    });

    it('persists toggled preferences on save and restores them after remounting', async () => {
      const { unmount } = await renderPage();

      fireEvent.click(switchFor(/email updates/i));
      fireEvent.click(switchFor(/security alerts/i));

      expect(switchFor(/email updates/i)).toHaveAttribute('aria-checked', 'false');
      expect(switchFor(/course updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/security alerts/i)).toHaveAttribute('aria-checked', 'false');

      const saveButton = screen.getByRole('button', { name: /save settings/i });
      fireEvent.click(saveButton);

      expect(saveButton).toBeDisabled();
      expect(saveButton).toHaveTextContent(/saving/i);

      await waitFor(
        () => expect(localStorage.getItem(getSettingStorageKey('user-1', 'emailUpdates'))).toBe('false'),
        { timeout: 3000 },
      );
      expect(localStorage.getItem(getSettingStorageKey('user-1', 'courseUpdates'))).toBe('true');
      expect(localStorage.getItem(getSettingStorageKey('user-1', 'securityAlerts'))).toBe('false');
      expect(await screen.findByText('Settings saved')).toBeInTheDocument();

      await waitFor(() => expect(screen.getByRole('button', { name: /save settings/i })).toBeEnabled());

      unmount();

      await renderPage();

      expect(switchFor(/email updates/i)).toHaveAttribute('aria-checked', 'false');
      expect(switchFor(/course updates/i)).toHaveAttribute('aria-checked', 'true');
      expect(switchFor(/security alerts/i)).toHaveAttribute('aria-checked', 'false');
    });
  });

  describe('data export', () => {
    it('shows progress, then success feedback when the export request succeeds', async () => {
      requestDataExport.mockResolvedValue({ message: 'We will email your archive shortly.' });
      await renderPage();

      const button = screen.getByRole('button', { name: /export my data/i });
      fireEvent.click(button);

      expect(button).toBeDisabled();
      expect(button).toHaveTextContent(/requesting/i);

      expect(await within(exportSection()).findByText('We will email your archive shortly.')).toBeInTheDocument();
      const toast = await screen.findByRole('status');
      expect(within(toast).getByText('Data Export Requested')).toBeInTheDocument();
      expect(within(toast).getByText('We will email your archive shortly.')).toBeInTheDocument();
      expect(requestDataExport).toHaveBeenCalledTimes(1);

      await waitFor(() => expect(screen.getByRole('button', { name: /export my data/i })).toBeEnabled());
    });

    it('surfaces the error and re-enables export when the request fails', async () => {
      requestDataExport.mockRejectedValue(new Error('Export service unavailable'));
      await renderPage();

      const button = screen.getByRole('button', { name: /export my data/i });
      fireEvent.click(button);

      expect(button).toBeDisabled();
      expect(button).toHaveTextContent(/requesting/i);

      expect(await within(exportSection()).findByText('Export service unavailable')).toBeInTheDocument();
      expect(within(exportSection()).queryByText(/export in progress/i)).not.toBeInTheDocument();

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText('Export Request Failed')).toBeInTheDocument();
      expect(within(alert).getByText('Export service unavailable')).toBeInTheDocument();

      await waitFor(() => expect(screen.getByRole('button', { name: /export my data/i })).toBeEnabled());
    });
  });

  describe('delete account', () => {
    it('opens the confirmation dialog from the danger zone and closes it on cancel', async () => {
      await renderPage();

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^delete account$/i }));

      const dialog = screen.getByRole('dialog', { name: /delete your account\?/i });
      expect(within(dialog).getByText(/step 1 of 2/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/this action is permanent/i)).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('two-factor authentication status', () => {
    it('shows the enabled state returned by the API', async () => {
      getTwoFactorStatus.mockResolvedValue({ enabled: true });

      await renderPage();

      expect(getTwoFactorStatus).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Enabled')).toBeInTheDocument();
    });

    it('falls back to disabled when the status lookup fails', async () => {
      getTwoFactorStatus.mockRejectedValue(new Error('network error'));

      await renderPage();

      expect(screen.getByText('Disabled')).toBeInTheDocument();
    });
  });
});
