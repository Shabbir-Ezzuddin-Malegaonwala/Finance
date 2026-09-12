import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { ApiEnvelope, TopTransactions, TransactionFilters } from '@/types/api';

const TOP_LIST_SIZE = 5;

export function useTopTransactions(filters: TransactionFilters, limit = TOP_LIST_SIZE) {
  return useQuery({
    queryKey: queryKeys.analytics.top(filters, limit),
    queryFn: ({ signal }) =>
      get<ApiEnvelope<TopTransactions>>('/analytics/top', { ...filters, limit }, { signal }).then(
        (envelope) => envelope.data,
      ),
  });
}
