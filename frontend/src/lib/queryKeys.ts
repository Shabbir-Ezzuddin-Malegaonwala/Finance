import type { TransactionFilters, TrendGranularity } from '@/types/api';

export const queryKeys = {
  auth: {
    session: ['auth', 'session'] as const,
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
  },
};
