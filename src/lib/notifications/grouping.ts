import { isToday, isYesterday } from 'date-fns';
import type { Notification } from '@/types';

export type NotificationGroupKey = 'today' | 'yesterday' | 'earlier';

export interface NotificationGroup {
  key: NotificationGroupKey;
  label: 'Today' | 'Yesterday' | 'Earlier';
  items: Notification[];
}

function groupKeyFor(createdAt: string): NotificationGroupKey {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'earlier';
  if (isToday(date)) return 'today';
  if (isYesterday(date)) return 'yesterday';
  return 'earlier';
}

/**
 * Split notifications into Today / Yesterday / Earlier, newest first inside
 * each group. Empty groups are omitted.
 */
export function groupNotificationsByDay(notifications: Notification[]): NotificationGroup[] {
  const groups: NotificationGroup[] = [
    { key: 'today', label: 'Today', items: [] },
    { key: 'yesterday', label: 'Yesterday', items: [] },
    { key: 'earlier', label: 'Earlier', items: [] },
  ];
  const byKey = new Map(groups.map((group) => [group.key, group]));

  [...notifications]
    .sort((a, b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0))
    .forEach((notification) => byKey.get(groupKeyFor(notification.createdAt))!.items.push(notification));

  return groups.filter((group) => group.items.length > 0);
}

/** Human-readable label for a notification type, e.g. COURSE_APPROVED → "Course approved". */
export function notificationTypeLabel(type: string): string {
  if (type === 'COURSE_ANNOUNCEMENT') return 'Announcement';
  const words = type.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
