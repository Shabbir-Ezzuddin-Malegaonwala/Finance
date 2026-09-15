import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, patch, post, type ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type {
  Notification,
  NotificationListMeta,
  NotificationListParams,
  NotificationsResponse,
} from '@/types/api';

const UNREAD_COUNT_PARAMS: NotificationListParams = { page: 1, limit: 1 };

/** The bell badge and the "Unread" pill both derive from the list envelope's meta. */
export function unreadCountFromMeta(meta: Pick<NotificationListMeta, 'unreadCount'> | undefined) {
  return Math.max(0, meta?.unreadCount ?? 0);
}

export function useNotifications(params: NotificationListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: ({ signal }) => get<NotificationsResponse>('/notifications', params, { signal }),
    placeholderData: (previous) => previous,
    enabled: options?.enabled,
  });
}

/** Lightweight `limit=1` probe: only `meta.unreadCount` is read from it. */
export function useUnreadCount(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: ({ signal }) =>
      get<NotificationsResponse>('/notifications', UNREAD_COUNT_PARAMS, { signal }),
    select: (response) => unreadCountFromMeta(response.meta),
    staleTime: 30_000,
    refetchInterval: 60_000,
    enabled: options?.enabled,
  });
}

type MarkReadVariables = { id: string; read: boolean };

type CacheSnapshot = [readonly unknown[], NotificationsResponse | undefined][];

function applyReadState(
  response: NotificationsResponse | undefined,
  id: string,
  read: boolean,
): NotificationsResponse | undefined {
  if (!response) return response;
  let changed = false;
  const data = response.data.map((notification) => {
    if (notification.id !== id || notification.read === read) return notification;
    changed = true;
    return { ...notification, read };
  });
  return {
    data: changed ? data : response.data,
    meta: {
      ...response.meta,
      unreadCount: unreadCountFromMeta(response.meta) + (changed ? (read ? -1 : 1) : 0),
    },
  };
}

/**
 * Toggles one notification's read state. Every cached notifications query (lists and the
 * unread-count probe) is patched optimistically and then reconciled with the server's copy —
 * no list refetch, so the row doesn't flicker back.
 */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation<Notification, ApiError, MarkReadVariables, CacheSnapshot>({
    mutationFn: ({ id, read }) =>
      patch<{ data: Notification }>(`/notifications/${id}/${read ? 'read' : 'unread'}`).then(
        (envelope) => envelope.data,
      ),
    onMutate: async ({ id, read }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.all });
      const snapshot = queryClient.getQueriesData<NotificationsResponse>({
        queryKey: queryKeys.notifications.all,
      });
      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: queryKeys.notifications.all },
        (previous) => applyReadState(previous, id, read),
      );
      return snapshot;
    },
    onError: (_error, _variables, snapshot) => {
      snapshot?.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSuccess: (notification) => {
      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: queryKeys.notifications.all },
        (previous) =>
          previous && {
            ...previous,
            data: previous.data.map((entry) =>
              entry.id === notification.id ? notification : entry,
            ),
          },
      );
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation<{ updated: number }, ApiError, void>({
    mutationFn: () =>
      post<{ data: { updated: number } }>('/notifications/read-all').then(
        (envelope) => envelope.data,
      ),
    onSuccess: () => {
      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: queryKeys.notifications.all },
        (previous) =>
          previous && {
            data: previous.data.map((entry) => (entry.read ? entry : { ...entry, read: true })),
            meta: { ...previous.meta, unreadCount: 0 },
          },
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
}
