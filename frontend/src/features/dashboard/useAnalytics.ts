import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type {
  ApiEnvelope,
  Summary,
  TransactionFilters,
  TransactionsResponse,
  TrendGranularity,
  TrendPoint,
} from '@/types/api';

const EMPTY_FILTERS: TransactionFilters = {};

export function useSummary(filters: TransactionFilters = EMPTY_FILTERS) {
  return useQuery({
    queryKey: queryKeys.analytics.summary(filters),
    queryFn: ({ signal }) =>
      get<ApiEnvelope<Summary>>('/analytics/summary', { ...filters }, { signal }).then(
        (envelope) => envelope.data,
      ),
  });
}

export function useTrends(
  granularity: TrendGranularity,
  filters: TransactionFilters = EMPTY_FILTERS,
) {
  return useQuery({
    queryKey: queryKeys.analytics.trends(filters, granularity),
    queryFn: ({ signal }) =>
      get<ApiEnvelope<TrendPoint[]>>(
        '/analytics/trends',
        { ...filters, granularity },
        { signal },
      ).then((envelope) => envelope.data),
  });
}

export function useRecentTransactions(limit = 5) {
  return useQuery({
    queryKey: queryKeys.transactions.list({ page: 1, limit, sort: 'date', order: 'desc' }),
    queryFn: ({ signal }) =>
      get<TransactionsResponse>(
        '/transactions',
        { page: 1, limit, sort: 'date', order: 'desc' },
        { signal },
      ),
  });
}
