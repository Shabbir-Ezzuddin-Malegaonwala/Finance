import { http, HttpResponse } from 'msw';
import type {
  ApiErrorBody,
  AuthSession,
  Breakdown,
  Summary,
  Transaction,
  TransactionsResponse,
  TrendPoint,
} from '@/types/api';

export const analystUser = {
  id: 'usr_analyst',
  email: 'analyst@loopr.finance',
  name: 'Aarav Mehta',
  avatarUrl: 'https://example.com/avatar.png',
  role: 'analyst',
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

export const mockBreakdown: Breakdown = {
  byCategory: [
    { category: 'Revenue', total: 27320.13, count: 150 },
    { category: 'Expense', total: 14974.46, count: 150 },
  ],
  byStatus: [
    { status: 'Paid', total: 30000, count: 186 },
    { status: 'Pending', total: 12294.59, count: 114 },
  ],
  byUser: [
    { userId: 'user_001', userName: 'Aarav Mehta', revenue: 10000, expenses: 4000, count: 77 },
  ],
};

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

export const handlers = [
  http.post('/api/auth/login', () => HttpResponse.json(session('login-token'))),
  http.post('/api/auth/refresh', () => HttpResponse.json(session('refreshed-token'))),
  http.post('/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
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
];
