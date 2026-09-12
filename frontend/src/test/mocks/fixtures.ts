import type {
  Breakdown,
  Notification,
  Report,
  Session,
  TopTransactions,
  Transaction,
} from '@/types/api';

const USER_NAMES: Record<string, string> = {
  user_001: 'Aarav Mehta',
  user_002: 'Priya Nair',
  user_003: 'Rohan Iyer',
  user_004: 'Sara Khan',
};

const datasetRow = (
  id: number,
  date: string,
  amount: number,
  category: Transaction['category'],
  status: Transaction['status'],
  userId: string,
): Transaction => ({
  id,
  date,
  amount,
  category,
  status,
  userId,
  userName: USER_NAMES[userId] ?? userId,
  userProfile: 'https://example.com/avatar.png',
});

export const mockTransactions: Transaction[] = [
  datasetRow(1, '2024-01-15T08:34:12.000Z', 1500, 'Revenue', 'Paid', 'user_001'),
  datasetRow(2, '2024-02-21T11:14:38.000Z', 1200.5, 'Expense', 'Paid', 'user_002'),
  datasetRow(3, '2024-03-03T18:22:04.000Z', 300.75, 'Revenue', 'Pending', 'user_003'),
  datasetRow(4, '2024-04-10T05:03:11.000Z', 5000, 'Expense', 'Paid', 'user_004'),
  datasetRow(5, '2024-05-20T12:01:45.000Z', 800, 'Revenue', 'Pending', 'user_001'),
  datasetRow(10, '2024-10-30T14:55:12.000Z', 1200, 'Expense', 'Pending', 'user_002'),
  datasetRow(17, '2024-05-13T07:20:30.000Z', 3500.5, 'Revenue', 'Paid', 'user_001'),
  datasetRow(37, '2024-01-27T12:40:53.000Z', 3800, 'Revenue', 'Pending', 'user_001'),
  datasetRow(57, '2024-05-10T17:11:21.000Z', 3800, 'Revenue', 'Pending', 'user_001'),
  datasetRow(92, '2024-03-15T11:22:49.000Z', 3500, 'Expense', 'Paid', 'user_003'),
  datasetRow(96, '2024-07-22T08:54:02.000Z', 3500, 'Expense', 'Paid', 'user_003'),
];

const transactionById = (id: number) => mockTransactions.find((row) => row.id === id)!;

export const mockTopTransactions: TopTransactions = {
  largestRevenue: [37, 57, 17].map(transactionById),
  largestExpenses: [4, 92, 96].map(transactionById),
};

export const mockBreakdown: Breakdown = {
  byCategory: [
    { category: 'Revenue', total: 339803.25, count: 150 },
    { category: 'Expense', total: 206605, count: 150 },
  ],
  byStatus: [
    { status: 'Paid', total: 341105.25, count: 186 },
    { status: 'Pending', total: 205303, count: 114 },
  ],
  byUser: [
    {
      userId: 'user_001',
      userName: 'Aarav Mehta',
      revenue: 154101,
      expenses: 6500,
      pendingRevenue: 74950.5,
      pendingExpenses: 0,
      paidRevenue: 79150.5,
      paidExpenses: 6500,
      net: 147601,
      count: 77,
    },
    {
      userId: 'user_002',
      userName: 'Priya Nair',
      revenue: 13600,
      expenses: 90502.5,
      pendingRevenue: 13600,
      pendingExpenses: 34901.75,
      paidRevenue: 0,
      paidExpenses: 55600.75,
      net: -76902.5,
      count: 77,
    },
    {
      userId: 'user_003',
      userName: 'Rohan Iyer',
      revenue: 165302.25,
      expenses: 19900,
      pendingRevenue: 49150.75,
      pendingExpenses: 0,
      paidRevenue: 116151.5,
      paidExpenses: 19900,
      net: 145402.25,
      count: 74,
    },
    {
      userId: 'user_004',
      userName: 'Sara Khan',
      revenue: 6800,
      expenses: 89702.5,
      pendingRevenue: 6800,
      pendingExpenses: 25900,
      paidRevenue: 0,
      paidExpenses: 63802.5,
      net: -82902.5,
      count: 72,
    },
  ],
};

export const mockSessions: Session[] = [
  {
    familyId: 'fam_current',
    createdAt: '2025-01-06T09:00:00.000Z',
    lastUsedAt: '2025-01-06T09:45:00.000Z',
    expiresAt: '2025-01-13T09:00:00.000Z',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
    ip: '203.0.113.10',
    current: true,
  },
  {
    familyId: 'fam_other',
    createdAt: '2025-01-04T18:30:00.000Z',
    lastUsedAt: '2025-01-05T07:10:00.000Z',
    expiresAt: '2025-01-11T18:30:00.000Z',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
    ip: '198.51.100.24',
    current: false,
  },
];

export const mockReports: Report[] = [
  {
    id: 'rpt_002',
    filename: 'pending-revenue.csv',
    status: 'generating',
    columns: ['date', 'amount', 'userName'],
    filters: { category: 'Revenue', status: 'Pending' },
    rowCount: null,
    sizeBytes: null,
    createdAt: '2025-01-06T09:40:00.000Z',
    completedAt: null,
    error: null,
  },
  {
    id: 'rpt_001',
    filename: 'transactions-2024.csv',
    status: 'ready',
    columns: ['id', 'date', 'amount', 'category', 'status', 'userId', 'userName'],
    filters: { sort: 'date', order: 'desc' },
    rowCount: 300,
    sizeBytes: 20480,
    createdAt: '2025-01-06T09:30:00.000Z',
    completedAt: '2025-01-06T09:30:01.000Z',
    error: null,
  },
];

export const mockReport = (overrides: Partial<Report> = {}): Report => ({
  ...mockReports[1]!,
  id: 'rpt_new',
  createdAt: '2025-01-06T10:00:00.000Z',
  completedAt: '2025-01-06T10:00:01.000Z',
  ...overrides,
});

export const mockReportCsv =
  '﻿ID,Date,Amount,Category,Status,User ID,User Name\r\n' +
  '1,2024-01-15T08:34:12.000Z,1500.00,Revenue,Paid,user_001,Aarav Mehta\r\n' +
  '2,2024-02-21T11:14:38.000Z,1200.50,Expense,Paid,user_002,Priya Nair\r\n';

const pendingNotification = (id: number, read: boolean): Notification => {
  const transaction = transactionById(id);
  const direction = transaction.category === 'Revenue' ? 'revenue from' : 'expense to';
  return {
    id: `ntf_pending_${id}`,
    key: `pending-${id}`,
    type: 'pending',
    title: `Pending ${direction} ${transaction.userName}`,
    body: `$${transaction.amount.toFixed(2)} on ${transaction.date.slice(0, 10)}`,
    amount: transaction.amount,
    transactionId: id,
    reportId: null,
    createdAt: transaction.date,
    read,
  };
};

export const mockNotifications: Notification[] = [
  {
    id: 'ntf_report_001',
    key: 'report-rpt_001',
    type: 'report',
    title: 'Report transactions-2024.csv is ready · 300 rows',
    body: 'Your report is ready to download.',
    amount: null,
    transactionId: null,
    reportId: 'rpt_001',
    createdAt: '2025-01-06T09:30:01.000Z',
    read: false,
  },
  pendingNotification(10, false),
  pendingNotification(5, true),
  {
    id: 'ntf_large_4',
    key: 'large-4',
    type: 'large',
    title: 'Large expense recorded',
    body: '$5000.00 to Sara Khan on 2024-04-10',
    amount: 5000,
    transactionId: 4,
    reportId: null,
    createdAt: '2024-04-10T05:03:11.000Z',
    read: false,
  },
  pendingNotification(3, true),
  {
    id: 'ntf_summary_2024_01',
    key: 'monthly-2024-01',
    type: 'summary',
    title: 'January 2024 summary',
    body: 'Revenue $53,100.00 · Expenses $2,150.00 · Net $50,950.00',
    amount: null,
    transactionId: null,
    reportId: null,
    createdAt: '2024-01-31T23:59:59.000Z',
    read: true,
  },
  pendingNotification(37, true),
];

export const mockNotification = (overrides: Partial<Notification> = {}): Notification => ({
  ...mockNotifications[0]!,
  ...overrides,
});
