import { useState } from 'react';
import { Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ExportModal } from '@/features/export/ExportModal';
import { usePreferences } from '@/features/preferences/usePreferences';
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  parseFilters,
  type Filters,
} from '@/features/transactions/filters';
import { FiltersBar } from '@/features/transactions/FiltersBar';
import { TransactionsTable } from '@/features/transactions/TransactionsTable';
import { useGrandTotal, useTransactions } from '@/features/transactions/useTransactions';

export function TransactionsPage() {
  const { pageSize } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const [exportOpen, setExportOpen] = useState(false);
  const defaults: Filters = { ...DEFAULT_FILTERS, limit: pageSize };
  const filters = parseFilters(searchParams, defaults);

  const setFilters = (next: Filters) => setSearchParams(filtersToSearchParams(next, defaults));

  const transactionsQuery = useTransactions(filters);
  const grandTotalQuery = useGrandTotal();

  const filteredTotal = transactionsQuery.data?.meta.total ?? 0;

  return (
    <div className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <FiltersBar
          filters={filters}
          onFiltersChange={setFilters}
          title={<h2 className="text-[28px] font-bold text-foreground">All transactions</h2>}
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
