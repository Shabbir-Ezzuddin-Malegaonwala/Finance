import type {
  NotificationListParams,
  ReportListParams,
  TransactionFilters,
  TrendGranularity,
} from '@/types/api';

export const queryKeys = {
  auth: {
    session: ['auth', 'session'] as const,
  },
  users: {
    me: ['users', 'me'] as const,
    preferences: ['users', 'preferences'] as const,
  },
  sessions: {
    all: ['sessions'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (params: NotificationListParams) => ['notifications', 'list', params] as const,
    unreadCount: ['notifications', 'unreadCount'] as const,
  },
  reports: {
    all: ['reports'] as const,
    list: (params: ReportListParams) => ['reports', 'list', params] as const,
    detail: (id: string) => ['reports', 'detail', id] as const,
  },
  transactions: {
    all: ['transactions'] as const,
    list: (params: Record<string, unknown>) => ['transactions', 'list', params] as const,
    detail: (id: number) => ['transactions', 'detail', id] as const,
    users: ['transactions', 'users'] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    summary: (filters: TransactionFilters) => ['analytics', 'summary', filters] as const,
    trends: (filters: TransactionFilters, granularity: TrendGranularity) =>
      ['analytics', 'trends', granularity, filters] as const,
    breakdown: (filters: TransactionFilters) => ['analytics', 'breakdown', filters] as const,
    top: (filters: TransactionFilters, limit: number) =>
      ['analytics', 'top', limit, filters] as const,
  },
};
