import { isToday, isYesterday } from 'date-fns';
import type { Notification } from '@/types';

// Shared by the notifications page and the header dropdown (Issue #488) so both
// group and label notifications the same way.

export type NotificationDayGroup = 'Today' | 'Yesterday' | 'Earlier';

export const NOTIFICATION_DAY_GROUPS: NotificationDayGroup[] = ['Today', 'Yesterday', 'Earlier'];

/** Buckets notifications by local calendar day, keeping the incoming order inside each bucket. */
export function groupNotificationsByDay(
  notifications: Notification[],
): Array<{ label: NotificationDayGroup; items: Notification[] }> {
  const buckets: Record<NotificationDayGroup, Notification[]> = { Today: [], Yesterday: [], Earlier: [] };

  notifications.forEach((n) => {
    const date = new Date(n.createdAt);
    if (Number.isNaN(date.getTime())) buckets.Earlier.push(n);
    else if (isToday(date)) buckets.Today.push(n);
    else if (isYesterday(date)) buckets.Yesterday.push(n);
    else buckets.Earlier.push(n);
  });

  return NOTIFICATION_DAY_GROUPS
    .map((label) => ({ label, items: buckets[label] }))
    .filter((group) => group.items.length > 0);
}

const TYPE_LABELS: Record<string, string> = {
  COURSE_ANNOUNCEMENT: 'Announcement',
  PRICE_DROP:          'Price drop',
};

/** "ASSIGNMENT_APPROVED" → "Assignment approved" */
export function notificationTypeLabel(type: string): string {
  if (TYPE_LABELS[type]) return TYPE_LABELS[type];
  const words = type.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Distinct notification types present in the list, sorted by label. */
export function notificationTypes(notifications: Notification[]): string[] {
  return Array.from(new Set(notifications.map((n) => n.type)))
    .sort((a, b) => notificationTypeLabel(a).localeCompare(notificationTypeLabel(b)));
}
