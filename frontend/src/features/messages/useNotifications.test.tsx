import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  unreadCountFromMeta,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '@/features/messages/useNotifications';
import { queryKeys } from '@/lib/queryKeys';
import { mockNotifications } from '@/test/mocks/fixtures';
import { apiError } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import type { NotificationsResponse } from '@/types/api';

const FIXTURE_UNREAD = mockNotifications.filter((notification) => !notification.read).length;

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

function useInbox() {
  return {
    list: useNotifications({ page: 1, limit: 20 }),
    unread: useUnreadCount(),
    markRead: useMarkRead(),
    markAllRead: useMarkAllRead(),
  };
}

let requests: { method: string; url: URL }[] = [];
const listRequests = () =>
  requests.filter(
    ({ method, url }) =>
      method === 'GET' &&
      url.pathname === '/api/notifications' &&
      url.searchParams.get('limit') !== '1',
  );

beforeEach(() => {
  requests = [];
  server.events.on('request:start', ({ request }) => {
    requests.push({ method: request.method, url: new URL(request.url) });
  });
});

afterEach(() => server.events.removeAllListeners());

describe('unreadCountFromMeta', () => {
  it('reads the unread count off the list meta and never goes negative', () => {
    expect(unreadCountFromMeta(undefined)).toBe(0);
    expect(unreadCountFromMeta({ unreadCount: 4 })).toBe(4);
    expect(unreadCountFromMeta({ unreadCount: -2 })).toBe(0);
  });
});

describe('useUnreadCount', () => {
  it('derives the bell count from meta.unreadCount of a limit=1 probe', async () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useUnreadCount(), { wrapper });

    await waitFor(() => expect(result.current.data).toBe(FIXTURE_UNREAD));
    const probe = requests.find(({ url }) => url.pathname === '/api/notifications');
    expect(probe?.url.searchParams.get('limit')).toBe('1');
  });
});

describe('useMarkRead', () => {
  it('patches the list and unread count in the cache without refetching the list', async () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(useInbox, { wrapper });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.unread.data).toBe(FIXTURE_UNREAD));

    const target = mockNotifications.find((notification) => !notification.read)!;
    const readStateOf = (id: string) =>
      result.current.list.data!.data.find((entry) => entry.id === id)!.read;
    const listFetchesBefore = listRequests().length;

    await act(async () => {
      await result.current.markRead.mutateAsync({ id: target.id, read: true });
    });

    await waitFor(() => expect(readStateOf(target.id)).toBe(true));
    expect(result.current.list.data!.meta.unreadCount).toBe(FIXTURE_UNREAD - 1);
    expect(result.current.unread.data).toBe(FIXTURE_UNREAD - 1);
    expect(
      requests.filter(
        ({ method, url }) =>
          method === 'PATCH' && url.pathname === `/api/notifications/${target.id}/read`,
      ),
    ).toHaveLength(1);
    expect(listRequests()).toHaveLength(listFetchesBefore);

    await act(async () => {
      await result.current.markRead.mutateAsync({ id: target.id, read: false });
    });
    await waitFor(() => expect(readStateOf(target.id)).toBe(false));
    expect(result.current.unread.data).toBe(FIXTURE_UNREAD);
    expect(listRequests()).toHaveLength(listFetchesBefore);
  });

  it('rolls the optimistic update back when the server rejects it', async () => {
    server.use(
      http.patch('/api/notifications/:id/read', () =>
        apiError({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' }, 404),
      ),
    );
    const { wrapper } = createWrapper();
    const { result } = renderHook(useInbox, { wrapper });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.unread.data).toBe(FIXTURE_UNREAD));

    const target = mockNotifications.find((notification) => !notification.read)!;
    const readStateOf = (id: string) =>
      result.current.list.data!.data.find((entry) => entry.id === id)!.read;
    await act(async () => {
      await result.current.markRead.mutateAsync({ id: target.id, read: true }).catch(() => {});
    });

    await waitFor(() => expect(result.current.markRead.isError).toBe(true));
    expect(readStateOf(target.id)).toBe(false);
    expect(result.current.unread.data).toBe(FIXTURE_UNREAD);
  });
});

describe('useMarkAllRead', () => {
  it('posts to /notifications/read-all, zeroes the cache, then invalidates notifications', async () => {
    const store = mockNotifications.map((notification) => ({ ...notification }));
    server.use(
      http.get('/api/notifications', () =>
        HttpResponse.json({
          data: store,
          meta: {
            page: 1,
            limit: 20,
            total: store.length,
            totalPages: 1,
            unreadCount: store.filter((entry) => !entry.read).length,
          },
        }),
      ),
      http.post('/api/notifications/read-all', () => {
        const updated = store.filter((entry) => !entry.read).length;
        store.forEach((entry) => {
          entry.read = true;
        });
        return HttpResponse.json({ data: { updated } });
      }),
    );

    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(useInbox, { wrapper });
    await waitFor(() => expect(result.current.unread.data).toBe(FIXTURE_UNREAD));

    let updated = 0;
    await act(async () => {
      ({ updated } = await result.current.markAllRead.mutateAsync());
    });

    expect(updated).toBe(FIXTURE_UNREAD);
    expect(
      requests.filter(
        ({ method, url }) => method === 'POST' && url.pathname === '/api/notifications/read-all',
      ),
    ).toHaveLength(1);
    await waitFor(() =>
      expect(result.current.list.data!.data.every((entry) => entry.read)).toBe(true),
    );
    expect(result.current.unread.data).toBe(0);

    // onSettled invalidates every notifications query; the refetch lands on the mutated store.
    await waitFor(() =>
      expect(
        queryClient.getQueryState(queryKeys.notifications.unreadCount)?.isInvalidated,
      ).toBeFalsy(),
    );
    expect(listRequests().length).toBeGreaterThan(1);
    const refetched = queryClient.getQueryData<NotificationsResponse>(
      queryKeys.notifications.list({ page: 1, limit: 20 }),
    );
    expect(refetched?.meta.unreadCount).toBe(0);
  });
});
