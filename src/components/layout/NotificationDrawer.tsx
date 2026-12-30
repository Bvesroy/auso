import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Info,
  X,
  XCircle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { Notification, NotificationSeverity } from '@/types/domain';

function SeverityIcon({ severity }: { severity: NotificationSeverity }) {
  switch (severity) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />;
    case 'warning':
      return <AlertTriangle className="h-4 w-4 text-[var(--status-warning)] shrink-0" />;
    case 'error':
      return <XCircle className="h-4 w-4 text-[var(--status-danger)] shrink-0" />;
    case 'info':
    default:
      return <Info className="h-4 w-4 text-[var(--status-info)] shrink-0" />;
  }
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function NotificationDrawer() {
  const {
    notificationDrawerOpen,
    closeNotificationDrawer,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!notificationDrawerOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeNotificationDrawer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notificationDrawerOpen, closeNotificationDrawer]);

  if (!notificationDrawerOpen) {
    return null;
  }

  const handleOpenNotification = (notification: Notification) => {
    if (notification.status === 'unread') {
      markNotificationRead(notification.id);
    }
    if (notification.actionRoute) {
      navigate(notification.actionRoute);
      closeNotificationDrawer();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={closeNotificationDrawer}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--text-secondary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Notifications
            </h2>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[var(--accent-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
                {unreadCount} unread
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
            <button
              type="button"
              onClick={closeNotificationDrawer}
              aria-label="Close notifications"
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Bell className="h-8 w-8 text-[var(--text-muted)] mb-2 opacity-60" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No notifications
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Agent events, approvals, and simulated publishing updates appear here.
              </p>
            </div>
          ) : (
            notifications.map((notification) => {
              const isUnread = notification.status === 'unread';
              return (
                <div
                  key={notification.id}
                  className={[
                    'px-4 py-3 transition-colors',
                    isUnread
                      ? 'bg-[var(--accent-subtle)]/40'
                      : 'hover:bg-[var(--bg-elevated)]/60',
                  ].join(' ')}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5">
                      <SeverityIcon severity={notification.severity} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenNotification(notification)}
                          className="text-left text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                        >
                          {notification.title}
                        </button>
                        {isUnread && (
                          <span
                            className="mt-1.5 h-2 w-2 rounded-full bg-[var(--accent-primary)] shrink-0"
                            title="Unread"
                          />
                        )}
                      </div>

                      <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                        {notification.message}
                      </p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 uppercase font-mono text-[10px]">
                            {notification.category}
                          </span>
                          <span className="font-mono">
                            {formatTimestamp(notification.createdAt)}
                          </span>
                        </div>

                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(notification.id)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            <Check className="h-3 w-3" />
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 flex items-center justify-between">
          <span className="text-[11px] text-[var(--text-muted)]">
            Phase 1 Simulated Feed
          </span>
          <Link
            to="/activity"
            onClick={closeNotificationDrawer}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Open Activity Centre →
          </Link>
        </div>
      </aside>
    </div>
  );
}
