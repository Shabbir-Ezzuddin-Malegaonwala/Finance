import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ExportModal } from '@/features/export/ExportModal';
import { filtersToSearchParams, parseFilters, type Filters } from '@/features/transactions/filters';
import { FiltersBar } from '@/features/transactions/FiltersBar';
import { TransactionsTable } from '@/features/transactions/TransactionsTable';
import { useTransactions } from '@/features/transactions/useTransactions';
import { get } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { TransactionsResponse } from '@/types/api';

function useGrandTotal() {
  return useQuery({
    queryKey: queryKeys.transactions.list({ page: 1, limit: 1 }),
    queryFn: ({ signal }) =>
      get<TransactionsResponse>('/transactions', { page: 1, limit: 1 }, { signal }),
    staleTime: 5 * 60 * 1000,
    select: (response) => response.meta.total,
  });
}

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [exportOpen, setExportOpen] = useState(false);
  const filters = parseFilters(searchParams);

  const setFilters = (next: Filters) => setSearchParams(filtersToSearchParams(next));

  const transactionsQuery = useTransactions(filters);
  const grandTotalQuery = useGrandTotal();

  const filteredTotal = transactionsQuery.data?.meta.total ?? 0;

  return (
    <div className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <FiltersBar
          filters={filters}
          onFiltersChange={setFilters}
          title={<h2 className="text-2xl font-semibold text-foreground">All transactions</h2>}
        />
        <Button type="button" onClick={() => setExportOpen(true)} className="gap-2 rounded-full">
          <Download className="h-4 w-4" aria-hidden="true" />
          Export
        </Button>
      </div>

      <div className="mt-6">
        <TransactionsTable
          response={transactionsQuery.data}
          isLoading={transactionsQuery.isLoading}
          isError={transactionsQuery.isError}
          filters={filters}
          onFiltersChange={setFilters}
          onRetry={() => transactionsQuery.refetch()}
        />
      </div>

      <ExportModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        filters={filters}
        filteredTotal={filteredTotal}
        grandTotal={grandTotalQuery.data ?? filteredTotal}
        previewRows={transactionsQuery.data?.data ?? []}
      />
    </div>
  );
}
