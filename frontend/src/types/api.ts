export type TransactionCategory = 'Revenue' | 'Expense';
export type TransactionStatus = 'Paid' | 'Pending';

export type Transaction = {
  id: number;
  date: string;
  amount: number;
  category: TransactionCategory;
  status: TransactionStatus;
  userId: string;
  userName: string;
  userProfile: string;
};

export type TransactionSortField = 'date' | 'amount' | 'category' | 'status' | 'userId' | 'id';
export type SortOrder = 'asc' | 'desc';

export type TransactionFilters = {
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  category?: TransactionCategory;
  status?: TransactionStatus;
  userId?: string;
};

export type TransactionSorting = { sort?: TransactionSortField; order?: SortOrder };

export type TransactionListParams = TransactionFilters &
  TransactionSorting & { page?: number; limit?: number };

export type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sort: TransactionSortField;
  order: SortOrder;
  filters: Partial<Record<keyof TransactionFilters, string | number | string[]>>;
};

export type TransactionsResponse = { data: Transaction[]; meta: ListMeta };

export type TransactionUser = { userId: string; name: string; avatarUrl: string };

export type PeriodTotals = { balance: number; revenue: number; expenses: number; savings: number };

export type Summary = PeriodTotals & {
  pendingRevenue: number;
  pendingExpenses: number;
  transactionCount: number;
  previousPeriod: PeriodTotals | null;
};

export type TrendGranularity = 'month' | 'week' | 'day';

export const TREND_GRANULARITY_LABELS: Record<TrendGranularity, string> = {
  month: 'Monthly',
  week: 'Weekly',
  day: 'Daily',
};

export type TrendPoint = { period: string; revenue: number; expenses: number; net: number };

export type BreakdownByCategory = { category: TransactionCategory; total: number; count: number };
export type BreakdownByStatus = { status: TransactionStatus; total: number; count: number };
export type BreakdownByUser = {
  userId: string;
  userName: string;
  revenue: number;
  expenses: number;
  pendingRevenue: number;
  pendingExpenses: number;
  paidRevenue: number;
  paidExpenses: number;
  net: number;
  count: number;
};

export type Breakdown = {
  byCategory: BreakdownByCategory[];
  byStatus: BreakdownByStatus[];
  byUser: BreakdownByUser[];
};

export type TopTransactions = { largestRevenue: Transaction[]; largestExpenses: Transaction[] };

export type PageSize = 10 | 25 | 50 | 100;
export type DateFormatPattern = 'EEE,d MMM yyyy' | 'dd/MM/yyyy' | 'yyyy-MM-dd' | 'MMM d, yyyy';
export type NumberLocale = 'en-US' | 'en-IN' | 'en-GB' | 'de-DE';
export type ExportPreset = 'finance-summary' | 'audit-trail' | 'everything';
export type EmailDigest = 'off' | 'weekly' | 'monthly';

export type Preferences = {
  pageSize: PageSize;
  dateFormat: DateFormatPattern;
  numberLocale: NumberLocale;
  defaultGranularity: TrendGranularity;
  defaultExportPreset: ExportPreset;
  emailDigest: EmailDigest;
};

export const DEFAULT_PREFERENCES: Preferences = {
  pageSize: 10,
  dateFormat: 'EEE,d MMM yyyy',
  numberLocale: 'en-US',
  defaultGranularity: 'month',
  defaultExportPreset: 'finance-summary',
  emailDigest: 'off',
};

export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  role: 'analyst' | 'member';
  preferences: Preferences;
  createdAt: string;
};

export type AuthSession = { accessToken: string; expiresIn: number; user: User };

export type ProfileUpdate = { name?: string; avatarUrl?: string };

export type PasswordChange = { currentPassword: string; newPassword: string };

export type Session = {
  familyId: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  userAgent: string | null;
  ip: string | null;
  current: boolean;
};

export type NotificationType = 'pending' | 'large' | 'summary' | 'report';

export type Notification = {
  id: string;
  key: string;
  type: NotificationType;
  title: string;
  body: string;
  amount: number | null;
  transactionId: number | null;
  reportId: string | null;
  createdAt: string;
  read: boolean;
};

export type NotificationListParams = {
  page?: number;
  limit?: number;
  unread?: boolean;
  type?: string;
};

export type NotificationListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount: number;
};

export type NotificationsResponse = { data: Notification[]; meta: NotificationListMeta };

export type ReportStatus = 'generating' | 'ready' | 'failed';

export type Report = {
  id: string;
  filename: string;
  status: ReportStatus;
  columns: ExportColumn[];
  filters: ExportFilters;
  rowCount: number | null;
  sizeBytes: number | null;
  createdAt: string;
  completedAt: string | null;
  error: string | null;
};

export type ReportListParams = { page?: number; limit?: number };

export type ReportListMeta = { page: number; limit: number; total: number; totalPages: number };

export type ReportsResponse = { data: Report[]; meta: ReportListMeta };

export type ApiEnvelope<T> = { data: T };

export type ApiErrorCode =
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_TOKEN_MISSING'
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_TOKEN_INVALID'
  | 'AUTH_REFRESH_INVALID'
  | 'VALIDATION_FAILED'
  | 'RATE_LIMITED'
  | 'ROUTE_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'EXPORT_NO_COLUMNS'
  | 'PASSWORD_INCORRECT'
  | 'SESSION_NOT_FOUND'
  | 'NOTIFICATION_NOT_FOUND'
  | 'REPORT_NOT_FOUND'
  | 'REPORT_NOT_READY'
  | 'REPORT_TOO_LARGE'
  | 'DB_UNAVAILABLE'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'REQUEST_ABORTED'
  | 'DOWNLOAD_FAILED';

export type ValidationIssue = { path: string; message: string };

export type ApiErrorContext = { issues?: ValidationIssue[] };

export type ApiErrorBody = {
  code: ApiErrorCode;
  message: string;
  requestId?: string;
  context?: ApiErrorContext;
};

export type ExportColumn = 'id' | 'date' | 'amount' | 'category' | 'status' | 'userId' | 'userName';

export const EXPORT_COLUMN_LABELS: Record<ExportColumn, string> = {
  id: 'ID',
  date: 'Date',
  amount: 'Amount',
  category: 'Category',
  status: 'Status',
  userId: 'User ID',
  userName: 'User Name',
};

export type ExportFilters = Partial<
  Record<
    | 'q'
    | 'dateFrom'
    | 'dateTo'
    | 'amountMin'
    | 'amountMax'
    | 'category'
    | 'status'
    | 'userId'
    | 'sort'
    | 'order',
    string | number
  >
>;

export type ExportRequest = {
  columns: ExportColumn[];
  filters?: ExportFilters;
  filename?: string;
};
