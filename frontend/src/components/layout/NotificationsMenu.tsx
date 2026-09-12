import { useState } from 'react';
import { Bell } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRelativeTime, notificationHref } from '@/features/messages/NotificationRow';
import { useMarkRead, useNotifications, useUnreadCount } from '@/features/messages/useNotifications';
import { cn } from '@/lib/utils';
import type { Notification, NotificationListParams } from '@/types/api';

const LATEST_NOTIFICATIONS: NotificationListParams = { page: 1, limit: 5 };

export function NotificationsMenu() {
  const navigate = useNavigate();
  const { pushApiErrorChip } = useAlertChips();
  const [open, setOpen] = useState(false);
  const unreadQuery = useUnreadCount();
  const latestQuery = useNotifications(LATEST_NOTIFICATIONS, { enabled: open });
  const markRead = useMarkRead();

  const unreadCount = unreadQuery.data ?? 0;
  const latest = latestQuery.data?.data ?? [];

  const openNotification = (notification: Notification) => {
    if (!notification.read) {
      markRead.mutate({ id: notification.id, read: true }, { onError: pushApiErrorChip });
    }
    const href = notificationHref(notification);
    if (href) navigate(href);
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          data-tour="bell"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          className="relative rounded-full"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 ? (
            <span
              data-testid="bell-badge"
              className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground ring-2 ring-background"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80" data-testid="bell-menu">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {latestQuery.isError ? (
          <p className="px-2 py-3 text-sm text-destructive">Couldn&apos;t load notifications</p>
        ) : latestQuery.isPending ? (
          <div className="space-y-2 px-2 py-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : latest.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">You&apos;re all caught up.</p>
        ) : (
          latest.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              data-testid="bell-notification"
              data-read={notification.read}
              onSelect={() => openNotification(notification)}
              className="items-start gap-3 py-2"
            >
              <span
                className={cn(
                  'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                  notification.read ? 'bg-transparent' : 'bg-primary',
                )}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block truncate text-sm',
                    notification.read ? 'text-muted-foreground' : 'font-semibold text-foreground',
                  )}
                >
                  {notification.title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {formatRelativeTime(notification.createdAt)}
                </span>
              </span>
              {notification.read ? null : <span className="sr-only">Unread</span>}
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            to="/messages"
            data-testid="bell-view-all"
            className="justify-center font-medium text-primary"
          >
            View all
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
