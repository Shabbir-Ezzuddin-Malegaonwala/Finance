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

export type TrendPoint = { period: string; revenue: number; expenses: number; net: number };

export type Breakdown = {
  byCategory: { category: TransactionCategory; total: number; count: number }[];
  byStatus: { status: TransactionStatus; total: number; count: number }[];
  byUser: { userId: string; userName: string; revenue: number; expenses: number; count: number }[];
};

export type AuthUser = { id: string; email: string; name: string; avatarUrl: string; role: string };

export type AuthSession = { accessToken: string; expiresIn: number; user: AuthUser };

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
