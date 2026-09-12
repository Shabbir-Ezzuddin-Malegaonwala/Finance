import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { WalletPage } from '@/features/wallet/WalletPage';
import { mockBreakdown } from '@/test/mocks/fixtures';
import { apiError, mockSummary } from '@/test/mocks/handlers';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';

function renderWallet() {
  return renderWithProviders(<WalletPage />, { route: '/wallet' });
}

describe('WalletPage', () => {
  it('renders the balance and the paid vs pending split from the summary', async () => {
    renderWallet();

    // mockSummary: balance 12,345.67 · revenue 27,320.13 (1,000 pending) · expenses 14,974.46 (500 pending)
    expect(await screen.findByTestId('wallet-balance')).toHaveTextContent('$12,345.67');
    expect(screen.getByTestId('wallet-paid')).toHaveTextContent('$12,345.67');
    expect(screen.getByTestId('wallet-pending')).toHaveTextContent('$500.00');
    expect(screen.getByTestId('wallet-projected')).toHaveTextContent('$12,845.67');
    expect(screen.getByText('Received $26,320.13 · Spent $14,474.46')).toBeInTheDocument();
    expect(screen.getByText('Receivable $1,000.00 · Payable $500.00')).toBeInTheDocument();

    expect(screen.getByTestId('wallet-revenue')).toHaveTextContent('$27,320.13');
    expect(screen.getByTestId('wallet-expenses')).toHaveTextContent('$14,974.46');
    expect(screen.getByTestId('wallet-count')).toHaveTextContent('300');
  });

  it('shows a negative pending figure when payables exceed receivables', async () => {
    server.use(
      http.get('/api/analytics/summary', () =>
        HttpResponse.json({ data: mockSummary({ pendingRevenue: 250, pendingExpenses: 900 }) }),
      ),
    );
    renderWallet();

    expect(await screen.findByTestId('wallet-pending')).toHaveTextContent('-$650.00');
    expect(screen.getByTestId('wallet-projected')).toHaveTextContent('$11,695.67');
  });

  it('renders one wallet card per byUser row with a deep link to that user’s transactions', async () => {
    renderWallet();

    const cards = await screen.findAllByTestId('wallet-user-card');
    expect(cards).toHaveLength(mockBreakdown.byUser.length);

    mockBreakdown.byUser.forEach((user, index) => {
      const card = within(cards[index]!);
      expect(card.getByRole('heading', { name: user.userName })).toBeInTheDocument();
      expect(
        card.getByRole('link', { name: `View transactions for ${user.userName}` }),
      ).toHaveAttribute('href', `/transactions?userId=${user.userId}`);
    });

    // user_002: revenue 13,600 · expenses 90,502.50 · net −76,902.50 · pending 13,600 − 34,901.75
    const priya = within(cards[1]!);
    expect(priya.getByTestId('wallet-user-revenue')).toHaveTextContent('$13,600.00');
    expect(priya.getByTestId('wallet-user-expenses')).toHaveTextContent('$90,502.50');
    expect(priya.getByTestId('wallet-user-net')).toHaveTextContent('-$76,902.50');
    expect(priya.getByTestId('wallet-user-pending')).toHaveTextContent('-$21,301.75');
    expect(priya.getByTestId('wallet-user-count')).toHaveTextContent('77');

    // /transactions/users only knows user_001, so only that card gets a portrait; the rest use initials.
    await waitFor(() =>
      expect(cards[0]!.querySelector('img')).toHaveAttribute(
        'src',
        'https://example.com/avatar.png',
      ),
    );
    expect(cards[1]!.querySelector('img')).toBeNull();
    expect(within(cards[1]!).getByText('PN')).toBeInTheDocument();
  });

  it('feeds the monthly trend series into the cash-flow chart', async () => {
    renderWallet();

    const points = await screen.findAllByTestId('cash-flow-point');
    expect(points.map((row) => row.dataset.period)).toEqual(['2024-01', '2024-02']);
    expect(within(points[0]!).getByTestId('cash-flow-net')).toHaveTextContent('$4,000.25');
    expect(within(points[1]!).getByTestId('cash-flow-net')).toHaveTextContent('$5,345.67');
    expect(within(points[0]!).getByRole('rowheader')).toHaveTextContent('Jan 2024');
  });

  it('shows skeletons while loading and none once every section has data', async () => {
    const { container } = renderWallet();

    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('wallet-balance')).not.toBeInTheDocument();

    await screen.findByTestId('wallet-balance');
    await screen.findAllByTestId('wallet-user-card');
    await screen.findAllByTestId('cash-flow-point');
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0);
  });

  it('isolates a failed summary to its own section and recovers on Retry', async () => {
    server.use(
      http.get(
        '/api/analytics/summary',
        () => apiError({ code: 'INTERNAL_ERROR', message: 'boom' }, 500),
        { once: true },
      ),
    );
    renderWallet();

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent("Couldn't load your wallet");
    expect(await screen.findAllByTestId('wallet-user-card')).toHaveLength(4);
    expect(await screen.findAllByTestId('cash-flow-point')).toHaveLength(2);

    fireEvent.click(within(error).getByRole('button', { name: /retry/i }));

    expect(await screen.findByTestId('wallet-balance')).toHaveTextContent('$12,345.67');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers Retry for the cash-flow and per-person sections independently', async () => {
    server.use(
      http.get('/api/analytics/trends', () =>
        apiError({ code: 'DB_UNAVAILABLE', message: 'down' }, 503),
      ),
      http.get('/api/analytics/breakdown', () =>
        apiError({ code: 'DB_UNAVAILABLE', message: 'down' }, 503),
      ),
    );
    renderWallet();

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      expect.stringContaining("Couldn't load cash flow"),
      expect.stringContaining("Couldn't load per-person wallets"),
    ]);
    expect(await screen.findByTestId('wallet-balance')).toBeInTheDocument();
    expect(screen.queryByTestId('wallet-user-card')).not.toBeInTheDocument();
  });

  it('shows empty states when there are no transactions in range', async () => {
    server.use(
      http.get('/api/analytics/summary', () =>
        HttpResponse.json({
          data: mockSummary({
            balance: 0,
            revenue: 0,
            expenses: 0,
            savings: 0,
            pendingRevenue: 0,
            pendingExpenses: 0,
            transactionCount: 0,
          }),
        }),
      ),
      http.get('/api/analytics/trends', () => HttpResponse.json({ data: [] })),
      http.get('/api/analytics/breakdown', () =>
        HttpResponse.json({ data: { byCategory: [], byStatus: [], byUser: [] } }),
      ),
    );
    renderWallet();

    await waitFor(() => expect(screen.getAllByTestId('empty-state')).toHaveLength(3));
    expect(screen.queryByTestId('wallet-balance')).not.toBeInTheDocument();
    expect(screen.queryByTestId('wallet-user-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cash-flow-point')).not.toBeInTheDocument();
  });
});
