'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { notificationsApi } from '@/lib/api/services';
import { timeAgo } from '@/lib/utils';
import { notificationHref } from '@/components/notifications/NotificationDropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Notification } from '@/types';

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
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading,       setLoading]       = useState(true);

  const load = () => {
    setLoading(true);
    notificationsApi.list()
      .then((r) => setNotifications(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllRead();
    load();
  };

  const handleMarkRead = async (id: string) => {
    await notificationsApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => n.id === id ? { ...n, read: true } : n),
    );
  };

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="section-heading">Notifications</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            {unread > 0 ? `${unread} unread` : 'All caught up'}
          </p>
        </div>
        {unread > 0 && (
          <button onClick={handleMarkAllRead} className="btn-secondary text-xs">
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-5 h-5 text-saffron-400 animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications yet"
          description="You’re all caught up for now. New course and platform updates will appear here."
        />
      ) : (
        <div className="card divide-y divide-ink-50">
          {notifications.map((n) => {
            const href = notificationHref(n);
            const hasTarget = href !== '/notifications';
            const rowClass = `w-full text-left p-4 flex items-start gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hamplard-primary ${
              n.read ? 'opacity-60' : ''
            } ${hasTarget || !n.read ? 'hover:bg-ink-50' : 'cursor-default'}`;
            const markRead = () => {
              if (!n.read) void handleMarkRead(n.id);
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
                      {n.type === 'COURSE_ANNOUNCEMENT' ? 'announcement' : n.type.replace(/_/g, ' ').toLowerCase()}
                    </span>
                  </span>
                  <span className="block text-xs text-ink-500 leading-relaxed">{n.message}</span>
                  <span className="block text-[10px] text-ink-400 mt-1">{timeAgo(n.createdAt)}</span>
                </span>
              </>
            );

            return hasTarget ? (
              <Link key={n.id} href={href} onClick={markRead} className={rowClass}>
                {content}
              </Link>
            ) : (
              // aria-disabled rather than disabled, so focus is kept after marking as read.
              <button
                key={n.id}
                type="button"
                onClick={markRead}
                aria-disabled={n.read}
                className={rowClass}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
