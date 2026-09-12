import { http, HttpResponse } from 'msw';
import {
  mockBreakdown,
  mockNotifications,
  mockReport,
  mockReportCsv,
  mockReports,
  mockSessions,
  mockTopTransactions,
} from '@/test/mocks/fixtures';
import {
  DEFAULT_PREFERENCES,
  type ApiErrorBody,
  type AuthSession,
  type ExportRequest,
  type PasswordChange,
  type Preferences,
  type ProfileUpdate,
  type Report,
  type Summary,
  type Transaction,
  type TransactionsResponse,
  type TrendPoint,
  type User,
} from '@/types/api';

export const analystUser: User = {
  id: 'usr_analyst',
  email: 'analyst@loopr.finance',
  name: 'Aarav Mehta',
  avatarUrl: 'https://example.com/avatar.png',
  role: 'analyst',
  preferences: DEFAULT_PREFERENCES,
  createdAt: '2024-01-01T00:00:00.000Z',
};

export const session = (accessToken: string): { data: AuthSession } => ({
  data: { accessToken, expiresIn: 900, user: analystUser },
});

export const apiError = (body: ApiErrorBody, status: number) =>
  HttpResponse.json({ requestId: 'req_test', ...body }, { status });

export const mockTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  date: '2024-01-15T08:34:12.000Z',
  amount: 1500,
  category: 'Revenue',
  status: 'Paid',
  userId: 'user_001',
  userName: 'Aarav Mehta',
  userProfile: 'https://example.com/avatar.png',
  ...overrides,
});

export const mockSummary = (overrides: Partial<Summary> = {}): Summary => ({
  balance: 12345.67,
  revenue: 27320.13,
  expenses: 14974.46,
  savings: 12345.67,
  pendingRevenue: 1000,
  pendingExpenses: 500,
  transactionCount: 300,
  previousPeriod: null,
  ...overrides,
});

export const mockTrends: TrendPoint[] = [
  { period: '2024-01', revenue: 12000.5, expenses: 8000.25, net: 4000.25 },
  { period: '2024-02', revenue: 15320.13, expenses: 9974.46, net: 5345.67 },
];

export const mockTransactionsResponse = (
  overrides: Partial<TransactionsResponse['meta']> = {},
): TransactionsResponse => ({
  data: [mockTransaction()],
  meta: {
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
    sort: 'date',
    order: 'desc',
    filters: {},
    ...overrides,
  },
});

const paginate = <T>(rows: T[], url: string) => {
  const { searchParams } = new URL(url);
  const page = Number(searchParams.get('page') ?? 1);
  const limit = Number(searchParams.get('limit') ?? 10);
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: {
      page,
      limit,
      total: rows.length,
      totalPages: Math.max(1, Math.ceil(rows.length / limit)),
    },
  };
};

const completedReport = (report: Report): Report =>
  report.status === 'generating'
    ? {
        ...report,
        status: 'ready',
        rowCount: 114,
        sizeBytes: 6144,
        completedAt: '2025-01-06T09:40:02.000Z',
      }
    : report;

const reportNotFound = () =>
  apiError({ code: 'REPORT_NOT_FOUND', message: 'Report not found' }, 404);

export const handlers = [
  http.post('/api/auth/login', () => HttpResponse.json(session('login-token'))),
  http.post('/api/auth/refresh', () => HttpResponse.json(session('refreshed-token'))),
  http.post('/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
  http.get('/api/auth/me', () => HttpResponse.json({ data: analystUser })),
  http.get('/api/auth/sessions', () => HttpResponse.json({ data: mockSessions })),
  http.delete('/api/auth/sessions', () => new HttpResponse(null, { status: 204 })),
  http.delete('/api/auth/sessions/:familyId', ({ params }) =>
    mockSessions.some((activeSession) => activeSession.familyId === params.familyId)
      ? new HttpResponse(null, { status: 204 })
      : apiError({ code: 'SESSION_NOT_FOUND', message: 'Session not found' }, 404),
  ),
  http.get('/api/users/me', () => HttpResponse.json({ data: analystUser })),
  http.patch('/api/users/me', async ({ request }) => {
    const update = (await request.json()) as ProfileUpdate;
    return HttpResponse.json({ data: { ...analystUser, ...update } });
  }),
  http.patch('/api/users/me/password', async ({ request }) => {
    const { currentPassword } = (await request.json()) as PasswordChange;
    return currentPassword === 'Analyst@123'
      ? new HttpResponse(null, { status: 204 })
      : apiError({ code: 'PASSWORD_INCORRECT', message: 'Current password is incorrect' }, 400);
  }),
  http.get('/api/users/me/preferences', () => HttpResponse.json({ data: analystUser.preferences })),
  http.put('/api/users/me/preferences', async ({ request }) =>
    HttpResponse.json({ data: (await request.json()) as Preferences }),
  ),
  http.get('/api/transactions', () => HttpResponse.json(mockTransactionsResponse())),
  http.get('/api/transactions/users', () =>
    HttpResponse.json({
      data: [
        { userId: 'user_001', name: 'Aarav Mehta', avatarUrl: 'https://example.com/avatar.png' },
      ],
    }),
  ),
  http.get('/api/analytics/summary', () => HttpResponse.json({ data: mockSummary() })),
  http.get('/api/analytics/trends', () => HttpResponse.json({ data: mockTrends })),
  http.get('/api/analytics/breakdown', () => HttpResponse.json({ data: mockBreakdown })),
  http.get('/api/analytics/top', ({ request }) => {
    const limit = Number(new URL(request.url).searchParams.get('limit') ?? 5);
    return HttpResponse.json({
      data: {
        largestRevenue: mockTopTransactions.largestRevenue.slice(0, limit),
        largestExpenses: mockTopTransactions.largestExpenses.slice(0, limit),
      },
    });
  }),
  http.get('/api/notifications', ({ request }) => {
    const { searchParams } = new URL(request.url);
    const unread = searchParams.get('unread');
    const types = searchParams.get('type')?.split(',');
    const matching = mockNotifications.filter(
      (notification) =>
        (unread === null || notification.read !== (unread === 'true')) &&
        (!types || types.includes(notification.type)),
    );
    const page = paginate(matching, request.url);
    const unreadCount = mockNotifications.filter((notification) => !notification.read).length;
    return HttpResponse.json({ ...page, meta: { ...page.meta, unreadCount } });
  }),
  http.patch('/api/notifications/:id/read', ({ params }) => {
    const notification = mockNotifications.find((candidate) => candidate.id === params.id);
    return notification
      ? HttpResponse.json({ data: { ...notification, read: true } })
      : apiError({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' }, 404);
  }),
  http.patch('/api/notifications/:id/unread', ({ params }) => {
    const notification = mockNotifications.find((candidate) => candidate.id === params.id);
    return notification
      ? HttpResponse.json({ data: { ...notification, read: false } })
      : apiError({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' }, 404);
  }),
  http.post('/api/notifications/read-all', () =>
    HttpResponse.json({
      data: { updated: mockNotifications.filter((notification) => !notification.read).length },
    }),
  ),
  http.post('/api/reports', async ({ request }) => {
    const {
      columns,
      filters = {},
      filename = 'transactions',
    } = (await request.json()) as ExportRequest;
    return HttpResponse.json(
      { data: mockReport({ columns, filters, filename: `${filename}.csv` }) },
      { status: 201 },
    );
  }),
  http.get('/api/reports', ({ request }) => HttpResponse.json(paginate(mockReports, request.url))),
  http.get('/api/reports/:id', ({ params }) => {
    const report = mockReports.find((candidate) => candidate.id === params.id);
    return report ? HttpResponse.json({ data: completedReport(report) }) : reportNotFound();
  }),
  http.get('/api/reports/:id/download', ({ params }) => {
    const report = mockReports.find((candidate) => candidate.id === params.id);
    if (!report) return reportNotFound();
    if (report.status !== 'ready')
      return apiError({ code: 'REPORT_NOT_READY', message: 'Report is still generating' }, 409);
    return new HttpResponse(mockReportCsv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${report.filename}"`,
        'X-Row-Count': String(report.rowCount),
      },
    });
  }),
  http.delete('/api/reports/:id', ({ params }) =>
    mockReports.some((candidate) => candidate.id === params.id)
      ? new HttpResponse(null, { status: 204 })
      : reportNotFound(),
  ),
];
