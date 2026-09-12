import { BellOff, CheckCheck } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { HelpHint } from '@/components/common/HelpHint';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DEFAULT_MESSAGE_STATE,
  MESSAGE_FILTERS,
  MESSAGE_FILTER_LABELS,
  messageStateToSearchParams,
  parseMessageState,
  toNotificationParams,
  type MessageFilter,
  type MessageListState,
} from '@/features/messages/filters';
import { NotificationRow } from '@/features/messages/NotificationRow';
import {
  unreadCountFromMeta,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
} from '@/features/messages/useNotifications';
import { cn } from '@/lib/utils';
import type { Notification, NotificationListMeta } from '@/types/api';

const SKELETON_ROWS = 5;

function FilterPills({
  active,
  unreadCount,
  onChange,
}: {
  active: MessageFilter;
  unreadCount: number;
  onChange: (filter: MessageFilter) => void;
}) {
  return (
    <div role="group" aria-label="Filter notifications" className="flex flex-wrap gap-2">
      {MESSAGE_FILTERS.map((filter) => {
        const isActive = filter === active;
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={isActive}
            data-testid={`message-filter-${filter}`}
            onClick={() => onChange(filter)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            {MESSAGE_FILTER_LABELS[filter]}
            {filter === 'unread' && unreadCount > 0 ? (
              <span
                data-testid="message-unread-count"
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                  isActive ? 'bg-primary-foreground/15' : 'bg-primary/20 text-primary',
                )}
              >
                {unreadCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function PaginationBar({
  meta,
  onPageChange,
}: {
  meta: NotificationListMeta;
  onPageChange: (page: number) => void;
}) {
  const firstRow = (meta.page - 1) * meta.limit + 1;
  const lastRow = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1">
      <p data-testid="pagination-summary" className="text-sm text-muted-foreground">
        Showing {firstRow}–{lastRow} of {meta.total}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-sm text-muted-foreground">
          Page {meta.page} of {meta.totalPages}
        </span>
        <button
          type="button"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function MessagesSkeleton() {
  return (
    <div data-testid="messages-skeleton" className="divide-y divide-border">
      {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
        <div key={index} className="flex items-start gap-4 py-5">
          <Skeleton className="h-11 w-11 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const state = parseMessageState(searchParams);

  const setState = (next: MessageListState) => setSearchParams(messageStateToSearchParams(next));

  const notificationsQuery = useNotifications(toNotificationParams(state));
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const notifications = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const unreadCount = unreadCountFromMeta(meta);
  const isEmpty =
    !notificationsQuery.isLoading && !notificationsQuery.isError && notifications.length === 0;

  const toggleRead = (notification: Notification) =>
    markRead.mutate(
      { id: notification.id, read: !notification.read },
      { onError: pushApiErrorChip },
    );

  const readAll = () =>
    markAllRead.mutate(undefined, {
      onSuccess: ({ updated }) =>
        pushChip(updated ? `Marked ${updated} as read` : 'All caught up', 'success'),
      onError: pushApiErrorChip,
    });

  return (
    <div className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="text-[28px] font-bold text-foreground">Inbox</h2>
            <HelpHint
              label="Inbox"
              text="Things worth a look: pending items, large amounts, monthly summaries, and finished reports."
            />
          </div>
          <FilterPills
            active={state.filter}
            unreadCount={unreadCount}
            onChange={(filter) => setState({ filter, page: 1 })}
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          className="gap-2 rounded-full"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={readAll}
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          Mark all as read
        </Button>
      </div>

      <div className="mt-6 space-y-4">
        {notificationsQuery.isError ? (
          <ErrorState
            title="Couldn't load notifications"
            action={{ label: 'Retry', onClick: () => notificationsQuery.refetch() }}
          />
        ) : notificationsQuery.isLoading ? (
          <MessagesSkeleton />
        ) : isEmpty ? (
          <EmptyState
            title="No notifications"
            description={
              state.filter === 'all' ? "You're all caught up." : 'Nothing matches this filter yet.'
            }
            icon={<BellOff className="h-6 w-6" aria-hidden="true" />}
            action={
              state.filter === 'all'
                ? undefined
                : { label: 'Show all', onClick: () => setState(DEFAULT_MESSAGE_STATE) }
            }
          />
        ) : (
          <ul
            data-testid="messages-list"
            aria-busy={notificationsQuery.isFetching}
            className={cn(
              'divide-y divide-border transition-opacity',
              notificationsQuery.isPlaceholderData ? 'opacity-60' : 'opacity-100',
            )}
          >
            {notifications.map((notification) => (
              <NotificationRow
                key={notification.id}
                notification={notification}
                onToggleRead={toggleRead}
                disabled={markAllRead.isPending}
              />
            ))}
          </ul>
        )}

        {meta && meta.totalPages > 1 && !isEmpty ? (
          <PaginationBar meta={meta} onPageChange={(page) => setState({ ...state, page })} />
        ) : null}
      </div>
    </div>
  );
}
