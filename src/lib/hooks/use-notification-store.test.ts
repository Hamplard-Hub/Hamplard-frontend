import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Notification } from '@/types';
import { useNotificationStore } from './use-notification-store';
import { notificationsApi } from '@/lib/api/services';

vi.mock('@/lib/api/services', () => ({
  notificationsApi: {
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
}));

const sampleNotifications: Notification[] = [
  {
    id: 'n-1',
    type: 'ENROLLMENT_CONFIRMED',
    title: 'Enrollment Confirmed',
    message: 'Welcome to the course.',
    data: null,
    read: false,
    createdAt: '2026-12-30T00:00:00Z',
  },
  {
    id: 'n-2',
    type: 'COURSE_APPROVED',
    title: 'Course Approved',
    message: 'Your course is live.',
    data: null,
    read: true,
    createdAt: '2026-12-29T00:00:00Z',
  },
];

describe('useNotificationStore.markRead', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useNotificationStore.setState({
      notifications: sampleNotifications.map((n) => ({ ...n })),
      loading: false,
      fetched: true,
    });
  });

  it('optimistically marks notification read and keeps it read on API success', async () => {
    vi.mocked(notificationsApi.markRead).mockResolvedValueOnce(undefined as never);

    const promise = useNotificationStore.getState().markRead('n-1');
    expect(useNotificationStore.getState().notifications[0].read).toBe(true);

    await promise;
    expect(notificationsApi.markRead).toHaveBeenCalledWith('n-1');
    expect(useNotificationStore.getState().notifications[0].read).toBe(true);
  });

  it('rolls back read state and rethrows when notificationsApi.markRead fails', async () => {
    const apiError = new Error('Network failure');
    vi.mocked(notificationsApi.markRead).mockRejectedValueOnce(apiError);

    const promise = useNotificationStore.getState().markRead('n-1');
    // Optimistically updated while request is in flight
    expect(useNotificationStore.getState().notifications[0].read).toBe(true);

    await expect(promise).rejects.toThrow('Network failure');

    const { notifications } = useNotificationStore.getState();
    expect(notifications[0].read).toBe(false);
    expect(notifications[1].read).toBe(true);
  });
});
