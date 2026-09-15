import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MessagesPage } from '@/features/messages/MessagesPage';
import { mockNotifications } from '@/test/mocks/fixtures';
import { apiError } from '@/test/mocks/handlers';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';
import type { Notification } from '@/types/api';

const unreadFixtures = mockNotifications.filter((notification) => !notification.read);
const ofType = (type: Notification['type']) =>
  mockNotifications.filter((notification) => notification.type === type);

function renderPage(initialEntry = '/messages') {
  return renderWithProviders(
    <Routes>
      <Route path="/messages" element={<MessagesPage />} />
      <Route path="/transactions" element={<p>transactions page</p>} />
    </Routes>,
    { route: initialEntry },
  );
}

const rows = () => screen.getAllByTestId('message-row');
const dots = () => screen.queryAllByTestId('message-unread-dot');

function statefulStore() {
  const store = mockNotifications.map((notification) => ({ ...notification }));
  server.use(
    http.get('/api/notifications', ({ request }) => {
      const { searchParams } = new URL(request.url);
      const unread = searchParams.get('unread');
      const types = searchParams.get('type')?.split(',');
      const matching = store.filter(
        (notification) =>
          (unread === null || notification.read !== (unread === 'true')) &&
          (!types || types.includes(notification.type)),
      );
      return HttpResponse.json({
        data: matching,
        meta: {
          page: 1,
          limit: 20,
          total: matching.length,
          totalPages: 1,
          unreadCount: store.filter((entry) => !entry.read).length,
        },
      });
    }),
    http.post('/api/notifications/read-all', () => {
      const updated = store.filter((entry) => !entry.read).length;
      store.forEach((entry) => {
        entry.read = true;
      });
      return HttpResponse.json({ data: { updated } });
    }),
  );
  return store;
}

let listFetches = 0;

beforeEach(() => {
  listFetches = 0;
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET' && new URL(request.url).pathname === '/api/notifications')
      listFetches += 1;
  });
});

afterEach(() => server.events.removeAllListeners());

describe('MessagesPage', () => {
  it('shows a skeleton, then the inbox with an unread dot only on unread rows', async () => {
    renderPage();
    expect(screen.getByTestId('messages-skeleton')).toBeInTheDocument();

    await screen.findByTestId('messages-list');
    expect(rows()).toHaveLength(mockNotifications.length);
    expect(dots()).toHaveLength(unreadFixtures.length);
    expect(rows()[0]).toHaveTextContent(mockNotifications[0]!.title);
    expect(screen.getByTestId('message-unread-count')).toHaveTextContent(
      String(unreadFixtures.length),
    );

    const [firstRow] = rows();
    expect(within(firstRow!).getByTestId('message-unread-dot')).toBeInTheDocument();
    expect(within(firstRow!).getByRole('button', { name: 'Mark as read' })).toBeInTheDocument();

    const readRow = rows().find((row) => row.dataset.read === 'true')!;
    expect(within(readRow).queryByTestId('message-unread-dot')).not.toBeInTheDocument();
    expect(within(readRow).getByRole('button', { name: 'Mark as unread' })).toBeInTheDocument();
  });

  it('marks a single row as read: the dot disappears and the count drops without a list refetch', async () => {
    renderPage();
    await screen.findByTestId('messages-list');
    const fetchesAfterLoad = listFetches;

    const [firstRow] = rows();
    fireEvent.click(within(firstRow!).getByRole('button', { name: 'Mark as read' }));

    await waitFor(() =>
      expect(within(rows()[0]!).queryByTestId('message-unread-dot')).not.toBeInTheDocument(),
    );
    expect(within(rows()[0]!).getByRole('button', { name: 'Mark as unread' })).toBeInTheDocument();
    expect(dots()).toHaveLength(unreadFixtures.length - 1);
    expect(screen.getByTestId('message-unread-count')).toHaveTextContent(
      String(unreadFixtures.length - 1),
    );

    // The default handler is stateless (a refetch would bring the dot back), so a stable
    // UI here proves the cache was patched rather than re-fetched.
    await waitFor(() => expect(listFetches).toBe(fetchesAfterLoad));
    expect(within(rows()[0]!).queryByTestId('message-unread-dot')).not.toBeInTheDocument();
  });

  it('narrows the list with the filter pills', async () => {
    renderPage();
    await screen.findByTestId('messages-list');

    fireEvent.click(screen.getByRole('button', { name: /^unread/i }));
    await waitFor(() => expect(rows()).toHaveLength(unreadFixtures.length));
    expect(rows().every((row) => row.dataset.read === 'false')).toBe(true);
    expect(screen.getByRole('button', { name: /^unread/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pending' }));
    await waitFor(() => expect(rows()).toHaveLength(ofType('pending').length));

    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    await waitFor(() => expect(rows()).toHaveLength(ofType('report').length));

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    await waitFor(() => expect(rows()).toHaveLength(mockNotifications.length));
  });

  it('reads the initial filter from the URL', async () => {
    renderPage('/messages?filter=large');
    await screen.findByTestId('messages-list');
    expect(rows()).toHaveLength(ofType('large').length);
    expect(screen.getByRole('button', { name: 'Large' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('marks everything read through POST /notifications/read-all and clears every dot', async () => {
    const store = statefulStore();
    renderPage();
    await screen.findByTestId('messages-list');
    expect(dots()).toHaveLength(unreadFixtures.length);

    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));

    await waitFor(() => expect(dots()).toHaveLength(0));
    expect(store.every((entry) => entry.read)).toBe(true);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled(),
    );
    expect(screen.queryByTestId('message-unread-count')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(`Marked ${unreadFixtures.length} as read`);
  });

  it('deep-links transaction-backed rows to the transactions search and report rows to /transactions', async () => {
    renderPage();
    await screen.findByTestId('messages-list');

    const pending = mockNotifications.find((notification) => notification.type === 'pending')!;
    const pendingRow = rows().find((row) => row.textContent?.includes(pending.title))!;
    expect(within(pendingRow).getByRole('link', { name: pending.title })).toHaveAttribute(
      'href',
      `/transactions?q=${pending.transactionId}`,
    );

    const report = mockNotifications.find((notification) => notification.type === 'report')!;
    const reportRow = rows().find((row) => row.textContent?.includes(report.title))!;
    expect(within(reportRow).getByRole('link', { name: report.title })).toHaveAttribute(
      'href',
      '/transactions?export=history',
    );

    const summary = mockNotifications.find((notification) => notification.type === 'summary')!;
    const summaryRow = rows().find((row) => row.textContent?.includes(summary.title))!;
    expect(within(summaryRow).queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the empty state for a filter with no matches and a way back to All', async () => {
    server.use(
      http.get('/api/notifications', () =>
        HttpResponse.json({
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0, unreadCount: 0 },
        }),
      ),
    );
    renderPage('/messages?filter=report');
    await screen.findByTestId('empty-state');
    expect(screen.getByText('No notifications')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows the error state with a Retry that refetches', async () => {
    let failures = 0;
    server.use(
      http.get('/api/notifications', () => {
        failures += 1;
        return apiError({ code: 'DB_UNAVAILABLE', message: 'Database unavailable' }, 503);
      }),
    );
    renderPage();
    await screen.findByTestId('error-state');

    server.resetHandlers();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByTestId('messages-list');
    expect(failures).toBe(1);
    expect(rows()).toHaveLength(mockNotifications.length);
  });
});
