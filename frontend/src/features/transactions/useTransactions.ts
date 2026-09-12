import { useQuery } from '@tanstack/react-query';
import { toApiQuery } from '@/features/transactions/filters';
import type { Filters } from '@/features/transactions/filters';
import { get } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { TransactionsResponse, TransactionUser } from '@/types/api';

export function useTransactions(filters: Filters) {
  return useQuery({
    queryKey: queryKeys.transactions.list(filters),
    queryFn: ({ signal }) =>
      get<TransactionsResponse>('/transactions', toApiQuery(filters), { signal }),
    placeholderData: (previous) => previous,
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
