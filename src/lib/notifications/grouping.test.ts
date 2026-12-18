import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Notification } from '@/types';
import { groupNotificationsByDay, notificationTypeLabel } from './grouping';

const notification = (id: string, createdAt: string, type = 'COURSE_APPROVED'): Notification => ({
  id,
  type,
  title: id,
  message: '',
  data: null,
  read: false,
  createdAt,
});

describe('groupNotificationsByDay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00'));
  });
  afterEach(() => vi.useRealTimers());

  it('splits notifications into Today, Yesterday and Earlier, newest first', () => {
    const groups = groupNotificationsByDay([
      notification('old', '2026-06-01T09:00:00'),
      notification('today-early', '2026-06-15T08:00:00'),
      notification('yesterday', '2026-06-14T20:00:00'),
      notification('today-late', '2026-06-15T11:00:00'),
    ]);

    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', 'Earlier']);
    expect(groups[0].items.map((n) => n.id)).toEqual(['today-late', 'today-early']);
    expect(groups[1].items.map((n) => n.id)).toEqual(['yesterday']);
    expect(groups[2].items.map((n) => n.id)).toEqual(['old']);
  });

  it('omits empty groups and files invalid dates under Earlier', () => {
    const groups = groupNotificationsByDay([notification('bad', 'not-a-date')]);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe('Earlier');
  });
});

describe('notificationTypeLabel', () => {
  it('turns enum-style types into readable labels', () => {
    expect(notificationTypeLabel('COURSE_APPROVED')).toBe('Course approved');
    expect(notificationTypeLabel('COURSE_ANNOUNCEMENT')).toBe('Announcement');
  });
});
