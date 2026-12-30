'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { timeAgo } from '@/lib/utils';
import { notificationHref } from '@/components/notifications/NotificationDropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { useNotificationStore } from '@/lib/hooks/use-notification-store';
import { useToast } from '@/lib/hooks/use-toast';
import { groupNotificationsByDay, notificationTypeLabel } from '@/lib/notifications/grouping';

const TYPE_COLORS: Record<string, string> = {
  COURSE_APPROVED:      'bg-leaf-50 text-leaf-700',
  COURSE_REJECTED:      'bg-red-50 text-red-700',
  ENROLLMENT_CONFIRMED: 'bg-saffron-50 text-saffron-700',
  COURSE_COMPLETED:     'bg-leaf-50 text-leaf-700',
  CERTIFICATE_ISSUED:   'bg-saffron-50 text-saffron-700',
  ASSIGNMENT_APPROVED:  'bg-leaf-50 text-leaf-700',
  ASSIGNMENT_REJECTED:  'bg-red-50 text-red-700',
  ASSIGNMENT_SUBMITTED: 'bg-blue-50 text-blue-700',
  PAYMENT_RECEIVED:     'bg-leaf-50 text-leaf-700',
  NEW_ENROLLMENT:       'bg-saffron-50 text-saffron-700',
  COURSE_ANNOUNCEMENT:  'bg-blue-50 text-blue-700',
  PRICE_DROP:           'bg-rose-50 text-rose-700',
};

const ALL_TYPES = 'ALL';

export default function NotificationsPage() {
  // Shared with the header dropdown, so marking items read here clears the
  // unread badge there too.
  const notifications      = useNotificationStore((state) => state.notifications);
  const loading            = useNotificationStore((state) => state.loading);
  const fetched            = useNotificationStore((state) => state.fetched);
  const fetchNotifications = useNotificationStore((state) => state.fetchNotifications);
  const markRead           = useNotificationStore((state) => state.markRead);
  const markAllRead        = useNotificationStore((state) => state.markAllRead);
  const { error: toastError } = useToast();

  const [typeFilter, setTypeFilter] = useState<string>(ALL_TYPES);

  // Always refresh on visit; the dropdown may have cached an older list.
  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const types = useMemo(
    () => Array.from(new Set(notifications.map((n) => n.type))).sort(),
    [notifications],
  );

  // Fall back to "All" if the selected type disappears from the list.
  const activeType = typeFilter === ALL_TYPES || types.includes(typeFilter) ? typeFilter : ALL_TYPES;

  const groups = useMemo(
    () => groupNotificationsByDay(
      activeType === ALL_TYPES ? notifications : notifications.filter((n) => n.type === activeType),
    ),
    [notifications, activeType],
  );

  const unread = notifications.filter((n) => !n.read).length;
  const showSpinner = loading && !fetched;

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const showSpinner = loading && !fetched;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="section-heading">Notifications</h1>
          <p className="text-sm text-ink-500 mt-0.5" aria-live="polite">
            {unread > 0 ? `${unread} unread` : 'All caught up'}
          </p>
        </div>
        {unread > 0 && (
          <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Mark all as read
          </button>
        )}
      </div>

      {types.length > 1 && (
        <div className="mb-4 flex items-center gap-2">
          <label htmlFor="notification-type-filter" className="text-xs font-medium text-ink-600">
            Type
          </label>
          <select
            id="notification-type-filter"
            value={activeType}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="input w-auto py-1.5 text-sm"
          >
            <option value={ALL_TYPES}>All notifications</option>
            {types.map((type) => (
              <option key={type} value={type}>{notificationTypeLabel(type)}</option>
            ))}
          </select>
        </div>
      )}

      {showSpinner ? (
        <div className="flex justify-center py-12" aria-label="Loading notifications">
          <Loader2 className="w-5 h-5 text-saffron-400 animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications yet"
          description="You’re all caught up for now. New course and platform updates will appear here."
        />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications of this type"
          description="Try another type to see more updates."
          actionLabel="Show all notifications"
          onAction={() => setTypeFilter(ALL_TYPES)}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-6 h-6" />}
          title="No notifications of this type"
          description="Try a different type to see more updates."
          actionLabel="Show all types"
          onAction={() => setTypeFilter(ALL_TYPES)}
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`notifications-${group.key}`}>
              <h2
                id={`notifications-${group.key}`}
                className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink-400"
              >
                {group.label}
              </h2>
              <ul className="card divide-y divide-ink-50">
                {group.items.map((n) => {
                  const href = notificationHref(n);
                  const hasTarget = href !== '/notifications';
                  const rowClass = `w-full text-left p-4 flex items-start gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hamplard-primary ${
                    n.read ? 'opacity-60' : ''
                  } ${hasTarget || !n.read ? 'hover:bg-ink-50' : 'cursor-default'}`;
                  const onActivate = () => {
                    if (!n.read) {
                      markRead(n.id).catch(() => {
                        toastError({
                          title: 'Could not update notification',
                          description: 'Failed to mark notification as read. Please try again.',
                        });
                      });
                    }
                  };

                  // Spans only: block elements are not valid inside a <button>.
                  const content = (
                    <>
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full flex-shrink-0 mt-2 ${
                          n.read ? 'bg-ink-200' : 'bg-saffron-500'
                        }`}
                      />
                      <span className="block min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2 mb-0.5">
                          <span className="text-sm font-medium text-ink-900">
                            {!n.read && <span className="sr-only">Unread: </span>}
                            {n.title}
                          </span>
                          <span className={`badge text-[10px] flex-shrink-0 ${
                            TYPE_COLORS[n.type] ?? 'bg-ink-100 text-ink-600'
                          }`}>
                            {notificationTypeLabel(n.type)}
                          </span>
                        </span>
                        <span className="block text-xs text-ink-500 leading-relaxed">{n.message}</span>
                        <span className="block text-[10px] text-ink-400 mt-1">{timeAgo(n.createdAt)}</span>
                      </span>
                    </>
                  );

                  return (
                    <li key={n.id}>
                      {hasTarget ? (
                        <Link href={href} onClick={onActivate} className={rowClass}>
                          {content}
                        </Link>
                      ) : (
                        // aria-disabled rather than disabled, so focus is kept after marking as read.
                        <button
                          type="button"
                          onClick={onActivate}
                          aria-disabled={n.read}
                          className={rowClass}
                        >
                          {content}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
