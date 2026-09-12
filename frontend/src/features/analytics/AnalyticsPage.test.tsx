import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { mockBreakdown, mockReport, mockTopTransactions } from '@/test/mocks/fixtures';
import { analystUser, apiError, mockSummary } from '@/test/mocks/handlers';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';
import { DEFAULT_PREFERENCES, type ExportRequest, type Preferences } from '@/types/api';

vi.mock('@/lib/download', () => ({
  downloadBlob: vi.fn(async (_response: Response, fallbackFilename: string) => fallbackFilename),
}));

function LocationProbe() {
  const { search } = useLocation();
  return <output data-testid="location">{search}</output>;
}

function renderAnalytics({
  url = '/analytics',
  preferences = DEFAULT_PREFERENCES,
}: {
  url?: string;
  preferences?: Preferences;
} = {}) {
  return renderWithProviders(
    <>
      <AnalyticsPage />
      <LocationProbe />
    </>,
    { user: { ...analystUser, preferences }, route: url },
  );
}

/** Records the query string of every request to `path` so tests can assert what the page asked for. */
function spyOnRequests(path: string, respond: () => Response) {
  const urls: URL[] = [];
  server.use(
    http.get(path, ({ request }) => {
      urls.push(new URL(request.url));
      return respond();
    }),
  );
  return urls;
}

describe('AnalyticsPage', () => {
  it('renders the top 5 lists from the /analytics/top fixture, ranked with amounts', async () => {
    renderAnalytics();

    const revenue = within(await screen.findByTestId('analytics-top-revenue'));
    const revenueItems = revenue.getAllByRole('listitem');
    expect(revenueItems).toHaveLength(mockTopTransactions.largestRevenue.length);
    mockTopTransactions.largestRevenue.forEach((transaction, index) => {
      const item = within(revenueItems[index]!);
      expect(item.getByText(transaction.userName)).toBeInTheDocument();
      expect(item.getByTestId('analytics-top-amount')).toHaveTextContent(
        `$${transaction.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      );
      expect(item.getByRole('link')).toHaveAttribute('href', `/transactions?q=${transaction.id}`);
    });

    const expenses = within(screen.getByTestId('analytics-top-expenses'));
    const expenseAmounts = expenses
      .getAllByTestId('analytics-top-amount')
      .map((cell) => cell.textContent);
    expect(expenseAmounts).toEqual(['$5,000.00', '$3,500.00', '$3,500.00']);
  });

  it('shows category and status legends with percentages from the breakdown fixture', async () => {
    renderAnalytics();

    const category = within(await screen.findByTestId('analytics-category'));
    expect(category.getAllByTestId('donut-legend-percent').map((el) => el.textContent)).toEqual([
      '62.2%',
      '37.8%',
    ]);
    expect(category.getByText('Revenue')).toBeInTheDocument();
    expect(category.getByText('Expense')).toBeInTheDocument();
    expect(category.getByText('$546,408.25')).toBeInTheDocument();

    const status = within(screen.getByTestId('analytics-status'));
    expect(status.getAllByTestId('donut-legend-percent').map((el) => el.textContent)).toEqual([
      '62.4%',
      '37.6%',
    ]);
    expect(status.getByText('Paid')).toBeInTheDocument();
    expect(status.getByText('Pending')).toBeInTheDocument();
  });

  it('renders KPI cards and a period-over-period delta when the API returns a previous period', async () => {
    server.use(
      http.get('/api/analytics/summary', () =>
        HttpResponse.json({
          data: mockSummary({
            previousPeriod: { balance: 10000, revenue: 20000, expenses: 20000, savings: 10000 },
          }),
        }),
      ),
    );
    renderAnalytics({ url: '/analytics?dateFrom=2024-01-01&dateTo=2024-03-31' });

    const balance = within(await screen.findByTestId('kpi-balance'));
    expect(balance.getByTestId('kpi-value')).toHaveTextContent('$12,345.67');
    // (12,345.67 − 10,000) / 10,000 = 23.5% — rising balance is good news.
    expect(balance.getByTestId('kpi-delta')).toHaveTextContent('23.5%');
    expect(balance.getByTestId('kpi-delta')).toHaveAttribute('data-direction', 'up');
    expect(balance.getByTestId('kpi-delta')).toHaveClass('text-primary');

    // Expenses fell 20,000 → 14,974.46 (−25.1%): a fall in expenses is also good news.
    const expenses = within(screen.getByTestId('kpi-expenses'));
    expect(expenses.getByTestId('kpi-delta')).toHaveTextContent('25.1%');
    expect(expenses.getByTestId('kpi-delta')).toHaveAttribute('data-direction', 'down');
    expect(expenses.getByTestId('kpi-delta')).toHaveClass('text-primary');
  });

  it('explains that a date range is needed for a comparison when there is no previous period', async () => {
    renderAnalytics();
    await screen.findByTestId('kpi-balance');
    expect(screen.queryByTestId('kpi-delta')).not.toBeInTheDocument();
    expect(screen.getAllByText('Pick a date range to compare')).toHaveLength(4);
  });

  it('passes the URL filter state to every analytics request', async () => {
    const summaryUrls = spyOnRequests('/api/analytics/summary', () =>
      HttpResponse.json({ data: mockSummary() }),
    );
    const topUrls = spyOnRequests('/api/analytics/top', () =>
      HttpResponse.json({ data: mockTopTransactions }),
    );
    renderAnalytics({
      url: '/analytics?dateFrom=2024-01-01&dateTo=2024-03-31&userId=user_001,user_003',
    });

    await screen.findByTestId('kpi-balance');
    await screen.findByTestId('analytics-top-revenue');
    expect(Object.fromEntries(summaryUrls[0]!.searchParams)).toEqual({
      dateFrom: '2024-01-01',
      dateTo: '2024-03-31',
      userId: 'user_001,user_003',
    });
    expect(Object.fromEntries(topUrls[0]!.searchParams)).toEqual({
      dateFrom: '2024-01-01',
      dateTo: '2024-03-31',
      userId: 'user_001,user_003',
      limit: '5',
    });
  });

  it('reflects filter bar changes in the URL and clears them again', async () => {
    renderAnalytics();
    await screen.findByTestId('kpi-balance');
    expect(screen.getByTestId('location')).toHaveTextContent('');

    fireEvent.click(screen.getByTestId('analytics-filter-user'));
    fireEvent.click(await screen.findByRole('option', { name: 'Aarav Mehta' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('?userId=user_001'),
    );

    fireEvent.click(screen.getByTestId('analytics-filter-date'));
    fireEvent.click(await screen.findByRole('button', { name: 'This year' }));
    const year = new Date().getFullYear();
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        `?dateFrom=${year}-01-01&dateTo=${year}-12-31&userId=user_001`,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(''));
    expect(screen.queryByRole('button', { name: /clear filters/i })).not.toBeInTheDocument();
  });

  it('"Export this view" opens the Export modal pre-filled with the current filters', async () => {
    const previewUrls = spyOnRequests('/api/transactions', () =>
      HttpResponse.json({
        data: [],
        meta: { page: 1, limit: 10, total: 300, totalPages: 30, sort: 'date', order: 'desc' },
      }),
    );
    const reportBodies: ExportRequest[] = [];
    server.use(
      http.post('/api/reports', async ({ request }) => {
        reportBodies.push((await request.json()) as ExportRequest);
        return HttpResponse.json(
          { data: mockReport({ id: 'rpt_view', filename: 'view.csv', rowCount: 12 }) },
          { status: 201 },
        );
      }),
    );
    renderAnalytics({
      url: '/analytics?dateFrom=2024-02-01&dateTo=2024-02-29&userId=user_002,user_004',
    });
    await screen.findByTestId('kpi-balance');
    expect(previewUrls.filter((url) => url.searchParams.get('limit') !== '1')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Export this view' }));

    const dialog = await screen.findByRole('dialog', { name: /export csv/i });
    expect(dialog).toHaveTextContent('Exporting 300 of 300 rows');
    await waitFor(() =>
      expect(
        previewUrls.map((url) => Object.fromEntries(url.searchParams)),
      ).toContainEqual({
        dateFrom: '2024-02-01',
        dateTo: '2024-02-29',
        userId: 'user_002,user_004',
        sort: 'date',
        order: 'desc',
        page: '1',
        limit: '10',
      }),
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Generate' }));

    await waitFor(() => expect(reportBodies).toHaveLength(1));
    expect(reportBodies[0]!.filters).toEqual({
      dateFrom: '2024-02-01',
      dateTo: '2024-02-29',
      userId: 'user_002,user_004',
      sort: 'date',
      order: 'desc',
    });
  });

  it('defaults the trend granularity to the user preference and lets it be changed', async () => {
    const trendUrls = spyOnRequests('/api/analytics/trends', () =>
      HttpResponse.json({
        data: [{ period: '2024-W02', revenue: 100, expenses: 50, net: 50 }],
      }),
    );
    renderAnalytics({ preferences: { ...DEFAULT_PREFERENCES, defaultGranularity: 'week' } });

    const trend = within(await screen.findByTestId('analytics-trend'));
    expect(trend.getByTestId('analytics-granularity')).toHaveTextContent('Weekly');
    await waitFor(() => expect(trendUrls[0]?.searchParams.get('granularity')).toBe('week'));
    expect(trend.getByTestId('analytics-trend-point')).toHaveAttribute('data-period', '2024-W02');

    fireEvent.click(trend.getByTestId('analytics-granularity'));
    fireEvent.click(await screen.findByRole('option', { name: 'Daily' }));
    await waitFor(() =>
      expect(trendUrls.map((url) => url.searchParams.get('granularity'))).toContain('day'),
    );
  });

  it('renders the per-user comparison rows from byUser', async () => {
    renderAnalytics();
    const rows = await screen.findAllByTestId('analytics-user-row');
    expect(rows.map((row) => row.dataset.userId)).toEqual(
      mockBreakdown.byUser.map((user) => user.userId),
    );
    expect(within(rows[1]!).getByTestId('analytics-user-net')).toHaveTextContent('-$76,902.50');
  });

  it('isolates a failed section and recovers it on Retry', async () => {
    server.use(
      http.get(
        '/api/analytics/top',
        () => apiError({ code: 'INTERNAL_ERROR', message: 'boom' }, 500),
        { once: true },
      ),
    );
    renderAnalytics();

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent("Couldn't load the largest transactions");
    expect(await screen.findByTestId('kpi-balance')).toBeInTheDocument();
    expect(await screen.findByTestId('analytics-category')).toBeInTheDocument();

    fireEvent.click(within(error).getByRole('button', { name: /retry/i }));

    expect(await screen.findByTestId('analytics-top-revenue')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows empty states when nothing matches the filters', async () => {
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
      http.get('/api/analytics/top', () =>
        HttpResponse.json({ data: { largestRevenue: [], largestExpenses: [] } }),
      ),
    );
    const { container } = renderAnalytics();

    // KPI row, trend, two donuts, per-user, two top lists.
    await waitFor(() => expect(screen.getAllByTestId('empty-state')).toHaveLength(7));
    expect(screen.queryByTestId('kpi-balance')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0);
  });
});
