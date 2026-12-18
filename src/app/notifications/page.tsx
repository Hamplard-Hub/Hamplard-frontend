'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, Filter, Loader2 } from 'lucide-react';
import { timeAgo } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import { useNotificationStore } from '@/lib/hooks/use-notification-store';
import {
  groupNotificationsByDay,
  notificationTypeLabel,
  notificationTypes,
} from '@/lib/notifications';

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
  // Shared with the header dropdown, so marking read here clears its badge too.
  const notifications      = useNotificationStore((state) => state.notifications);
  const loading            = useNotificationStore((state) => state.loading);
  const fetched            = useNotificationStore((state) => state.fetched);
  const fetchNotifications = useNotificationStore((state) => state.fetchNotifications);
  const markRead           = useNotificationStore((state) => state.markRead);
  const markAllRead        = useNotificationStore((state) => state.markAllRead);

  const [typeFilter, setTypeFilter] = useState<string>(ALL_TYPES);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const types = useMemo(() => notificationTypes(notifications), [notifications]);

  // A filter can outlive its last notification (e.g. after a refresh) — fall back to all.
  const activeFilter = typeFilter === ALL_TYPES || types.includes(typeFilter) ? typeFilter : ALL_TYPES;

  const visible = useMemo(
    () => (activeFilter === ALL_TYPES ? notifications : notifications.filter((n) => n.type === activeFilter)),
    [notifications, activeFilter],
  );
  const groups = useMemo(() => groupNotificationsByDay(visible), [visible]);

  const unread = notifications.filter((n) => !n.read).length;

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
        <div className="flex flex-wrap items-center gap-2">
          {types.length > 1 && (
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400 pointer-events-none" aria-hidden="true" />
              <label htmlFor="notification-type-filter" className="sr-only">Filter by notification type</label>
              <select
                id="notification-type-filter"
                value={activeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="input text-xs py-2 pl-8"
              >
                <option value={ALL_TYPES}>All types</option>
                {types.map((type) => (
                  <option key={type} value={type}>{notificationTypeLabel(type)}</option>
                ))}
              </select>
            </div>
          )}
          {unread > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="btn-secondary text-xs"
            >
              {markingAll
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                : <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              Mark all as read
            </button>
          )}
        </div>
      </div>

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
          icon={<Filter className="w-6 h-6" />}
          title="No notifications of this type"
          description="Try a different type to see more updates."
          actionLabel="Show all types"
          onAction={() => setTypeFilter(ALL_TYPES)}
        />
      ) : (
        <div className="space-y-6">
          {groups.map(({ label, items }) => (
            <section key={label} aria-labelledby={`notifications-${label}`}>
              <h2
                id={`notifications-${label}`}
                className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink-400"
              >
                {label}
              </h2>
              <ul className="card divide-y divide-ink-50">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => !n.read && markRead(n.id)}
                      aria-label={n.read ? undefined : `Mark as read: ${n.title}`}
                      className={`w-full text-left p-4 flex items-start gap-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-saffron-500 ${
                        n.read ? 'opacity-60 cursor-default' : 'cursor-pointer hover:bg-ink-50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 mt-2 ${
                        n.read ? 'bg-ink-200' : 'bg-saffron-500'
                      }`} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2 mb-0.5">
                          <span className="text-sm font-medium text-ink-900">{n.title}</span>
                          <span className={`badge text-[10px] flex-shrink-0 ${
                            TYPE_COLORS[n.type] ?? 'bg-ink-100 text-ink-600'
                          }`}>
                            {notificationTypeLabel(n.type)}
                          </span>
                        </span>
                        <span className="block text-xs text-ink-500 leading-relaxed">{n.message}</span>
                        <span className="block text-[10px] text-ink-400 mt-1">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
