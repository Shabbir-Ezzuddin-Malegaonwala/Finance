import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { mockNotifications } from '@/test/mocks/fixtures';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';

const unreadFixtures = mockNotifications.filter((notification) => !notification.read);
const user = userEvent.setup({ pointerEventsCheck: 0 });

function renderShell(initialEntry = '/') {
  return renderWithProviders(
    <Routes>
      <Route element={<AppShell />}>
        {[
          '/',
          '/transactions',
          '/wallet',
          '/analytics',
          '/personal',
          '/messages',
          '/settings',
          '/help',
        ].map(
          (path) => (
            <Route key={path} path={path} element={<p>page {path}</p>} />
          ),
        )}
      </Route>
    </Routes>,
    { route: initialEntry },
  );
}

function unreadCountResponse(unreadCount: number) {
  return http.get('/api/notifications', ({ request }) => {
    const { searchParams } = new URL(request.url);
    return HttpResponse.json({
      data: mockNotifications.slice(0, Number(searchParams.get('limit'))),
      meta: { page: 1, limit: 5, total: mockNotifications.length, totalPages: 1, unreadCount },
    });
  });
}

describe('AppShell', () => {
  it('renders all eight sidebar links and marks the current route active', async () => {
    renderShell('/wallet');

    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    const links = [
      ['nav-dashboard', '/'],
      ['nav-transactions', '/transactions'],
      ['nav-wallet', '/wallet'],
      ['nav-analytics', '/analytics'],
      ['nav-personal', '/personal'],
      ['nav-messages', '/messages'],
      ['nav-settings', '/settings'],
      ['nav-help', '/help'],
    ] as const;
    links.forEach(([testId, href]) => expect(nav.getByTestId(testId)).toHaveAttribute('href', href));
    expect(nav.getByTestId('nav-wallet')).toHaveAttribute('aria-current', 'page');
    expect(nav.getByTestId('nav-wallet')).toHaveClass('text-primary');
    expect(nav.getByTestId('nav-dashboard')).not.toHaveAttribute('aria-current');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Wallet');
  });

  it('titles the topbar per route', () => {
    const titles: [string, string][] = [
      ['/', 'Dashboard'],
      ['/transactions', 'Transactions'],
      ['/analytics', 'Analytics'],
      ['/personal', 'Personal'],
      ['/messages', 'Messages'],
      ['/settings', 'Settings'],
    ];
    titles.forEach(([path, title]) => {
      const { unmount } = renderShell(path);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
      unmount();
    });
  });

  it('shows the unread count on the bell', async () => {
    renderShell();
    expect(await screen.findByTestId('bell-badge')).toHaveTextContent(
      String(unreadFixtures.length),
    );
  });

  it('caps the badge at 99+', async () => {
    server.use(unreadCountResponse(250));
    renderShell();
    expect(await screen.findByTestId('bell-badge')).toHaveTextContent('99+');
  });

  it('hides the badge when nothing is unread', async () => {
    server.use(unreadCountResponse(0));
    renderShell();
    await screen.findByRole('button', { name: 'Notifications' });
    expect(screen.queryByTestId('bell-badge')).not.toBeInTheDocument();
  });

  it('lists the latest 5 in the bell dropdown, marks one read on click and deep-links it', async () => {
    const readRequests = vi.fn();
    server.use(
      http.patch('/api/notifications/:id/read', ({ params }) => {
        readRequests(params.id);
        const notification = mockNotifications.find((entry) => entry.id === params.id)!;
        return HttpResponse.json({ data: { ...notification, read: true } });
      }),
    );
    renderShell();
    await screen.findByTestId('bell-badge');

    await user.click(screen.getByRole('button', { name: /notifications/i }));

    const menu = await screen.findByTestId('bell-menu');
    const items = await within(menu).findAllByTestId('bell-notification');
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent(mockNotifications[0]!.title);
    expect(items[0]).toHaveAttribute('data-read', 'false');
    expect(within(menu).getByTestId('bell-view-all')).toHaveAttribute('href', '/messages');

    fireEvent.click(items[0]!);

    await waitFor(() => expect(readRequests).toHaveBeenCalledWith(mockNotifications[0]!.id));
    expect(await screen.findByText('page /transactions')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('bell-badge')).toHaveTextContent(String(unreadFixtures.length - 1)),
    );
  });

  it('shows a one-line subtitle under the page title', () => {
    renderShell('/');
    expect(screen.getByText('Your money at a glance')).toBeInTheDocument();
  });

  it('opens the help menu with Replay tour, Help & FAQ and Keyboard shortcuts', async () => {
    renderShell('/');

    await user.click(screen.getByRole('button', { name: 'Help' }));
    const menu = await screen.findByTestId('help-menu');
    expect(within(menu).getByText('Replay tour')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Help & FAQ' })).toHaveAttribute(
      'href',
      '/help',
    );
    expect(within(menu).getByText('Keyboard shortcuts')).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: 'Help & FAQ' }));
    expect(await screen.findByText('page /help')).toBeInTheDocument();
  });

  it('opens the keyboard shortcuts dialog from the help menu', async () => {
    renderShell('/');

    await user.click(screen.getByRole('button', { name: 'Help' }));
    await user.click(await screen.findByText('Keyboard shortcuts'));

    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(dialog).getByText('Focus search')).toBeInTheDocument();
  });

  it('replays the tour for the current page from the help menu', async () => {
    renderShell('/');

    await user.click(screen.getByRole('button', { name: 'Help' }));
    await user.click(await screen.findByText('Replay tour'));

    expect(await screen.findByTestId('tour-welcome')).toBeInTheDocument();
  });

  it('opens the mobile drawer with the same eight links and closes it on navigation', async () => {
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));

    const drawer = await screen.findByRole('dialog', { name: 'Navigation' });
    expect(within(drawer).getAllByRole('link')).toHaveLength(8);

    await user.click(within(drawer).getByTestId('nav-settings'));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Settings');
  });
});
