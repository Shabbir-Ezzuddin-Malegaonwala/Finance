import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { CalendarRange, Clock, FileText, TrendingUp, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Notification, NotificationType } from '@/types/api';

const TYPE_STYLES: Record<NotificationType, { icon: LucideIcon; className: string }> = {
  pending: { icon: Clock, className: 'bg-accent/15 text-accent' },
  large: { icon: TrendingUp, className: 'bg-primary/15 text-primary' },
  summary: { icon: CalendarRange, className: 'bg-surface text-muted-foreground' },
  report: { icon: FileText, className: 'bg-primary/15 text-primary' },
};

/** Where a notification leads: the matching transaction, the transactions page (reports), or nowhere. */
export function notificationHref(notification: Notification): string | null {
  if (notification.type === 'report') return '/transactions?export=history';
  if (notification.transactionId !== null) return `/transactions?q=${notification.transactionId}`;
  return null;
}

export function formatRelativeTime(iso: string) {
  return formatDistanceToNowStrict(parseISO(iso), { addSuffix: true });
}

export function NotificationRow({
  notification,
  onToggleRead,
  disabled = false,
}: {
  notification: Notification;
  onToggleRead: (notification: Notification) => void;
  disabled?: boolean;
}) {
  const { formatDate } = usePreferences();
  const { icon: Icon, className } = TYPE_STYLES[notification.type];
  const href = notificationHref(notification);

  return (
    <li
      data-testid="message-row"
      data-read={notification.read}
      className={cn(
        'flex items-start gap-4 py-5 transition-colors',
        notification.read ? 'opacity-70' : 'opacity-100',
      )}
    >
      <div
        className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', className)}
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {notification.read ? null : (
            <span
              data-testid="message-unread-dot"
              className="h-2 w-2 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
          {href ? (
            <Link
              to={href}
              data-testid="message-link"
              onClick={() => {
                if (!notification.read) onToggleRead(notification);
              }}
              className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
            >
              {notification.title}
            </Link>
          ) : (
            <span className="truncate text-sm font-semibold text-foreground">
              {notification.title}
            </span>
          )}
          {notification.read ? null : <span className="sr-only">Unread</span>}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
        <time
          dateTime={notification.createdAt}
          title={formatDate(notification.createdAt)}
          className="mt-1 block text-xs text-muted-foreground/80"
        >
          {formatRelativeTime(notification.createdAt)}
        </time>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={() => onToggleRead(notification)}
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        {notification.read ? 'Mark as unread' : 'Mark as read'}
      </Button>
    </li>
  );
}
