import { useQuery } from '@tanstack/react-query';
import { toApiQuery } from '@/features/transactions/filters';
import type { Filters } from '@/features/transactions/filters';
import { get } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { TransactionsResponse, TransactionUser } from '@/types/api';

export function useTransactions(filters: Filters, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.transactions.list(filters),
    queryFn: ({ signal }) =>
      get<TransactionsResponse>('/transactions', toApiQuery(filters), { signal }),
    placeholderData: (previous) => previous,
    enabled: options?.enabled,
  });
}

export function useGrandTotal() {
  return useQuery({
    queryKey: queryKeys.transactions.list({ page: 1, limit: 1 }),
    queryFn: ({ signal }) =>
      get<TransactionsResponse>('/transactions', { page: 1, limit: 1 }, { signal }),
    staleTime: 5 * 60 * 1000,
    select: (response) => response.meta.total,
  });
}

export function useTransactionUsers() {
  return useQuery({
    queryKey: queryKeys.transactions.users,
    queryFn: ({ signal }) =>
      get<{ data: TransactionUser[] }>('/transactions/users', undefined, { signal }).then(
        (envelope) => envelope.data,
      ),
    staleTime: 5 * 60 * 1000,
  });
}
