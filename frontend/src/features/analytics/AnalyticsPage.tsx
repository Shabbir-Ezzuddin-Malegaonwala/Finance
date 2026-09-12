import { useState } from 'react';
import { Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { HelpHint } from '@/components/common/HelpHint';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/button';
import { CategoryDonut, CategoryDonutSkeleton } from '@/features/analytics/CategoryDonut';
import { FilterBar } from '@/features/analytics/FilterBar';
import {
  filtersToSearchParams,
  parseFilters,
  toApiQuery,
  toTransactionFilters,
  type AnalyticsFilters,
} from '@/features/analytics/filters';
import { KpiRow, KpiRowSkeleton } from '@/features/analytics/KpiRow';
import { StatusDonut, StatusDonutSkeleton } from '@/features/analytics/StatusDonut';
import { TopLists, TopListsSkeleton } from '@/features/analytics/TopLists';
import { TrendChart, TrendChartSkeleton } from '@/features/analytics/TrendChart';
import { useTopTransactions } from '@/features/analytics/useTopTransactions';
import {
  UserComparisonChart,
  UserComparisonChartSkeleton,
} from '@/features/analytics/UserComparisonChart';
import { useBreakdown, useSummary, useTrends } from '@/features/dashboard/useAnalytics';
import { ExportModal } from '@/features/export/ExportModal';
import { usePreferences } from '@/features/preferences/usePreferences';
import { useGrandTotal, useTransactions } from '@/features/transactions/useTransactions';
import type { TrendGranularity } from '@/types/api';

export function AnalyticsPage() {
  const { defaultGranularity } = usePreferences();
  const [granularity, setGranularity] = useState<TrendGranularity>(defaultGranularity);
  const [exportOpen, setExportOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseFilters(searchParams);
  const setFilters = (next: AnalyticsFilters) => setSearchParams(filtersToSearchParams(next));

  const apiFilters = toApiQuery(filters);
  const summaryQuery = useSummary(apiFilters);
  const trendsQuery = useTrends(granularity, apiFilters);
  const breakdownQuery = useBreakdown(apiFilters);
  const topQuery = useTopTransactions(apiFilters);

  const exportFilters = toTransactionFilters(filters);
  const previewQuery = useTransactions(exportFilters, { enabled: exportOpen });
  const grandTotalQuery = useGrandTotal();

  const filteredTotal = summaryQuery.data?.transactionCount ?? 0;
  const isEmpty = summaryQuery.data?.transactionCount === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterBar filters={filters} onFiltersChange={setFilters} />
        <div className="flex items-center gap-2">
          <Button type="button" onClick={() => setExportOpen(true)} className="gap-2 rounded-full">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export this view
          </Button>
          <HelpHint
            label="Export this view"
            text="Creates a CSV report with exactly these filters."
          />
        </div>
      </div>

      {summaryQuery.isError ? (
        <ErrorState
          title="Couldn't load the summary"
          description="Something went wrong loading the period totals."
          action={{ label: 'Retry', onClick: () => summaryQuery.refetch() }}
        />
      ) : summaryQuery.data ? (
        isEmpty ? (
          <EmptyState
            title="No transactions in this view"
            description="Widen the date range or pick different people to see totals."
          />
        ) : (
          <KpiRow summary={summaryQuery.data} />
        )
      ) : (
        <KpiRowSkeleton />
      )}

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {trendsQuery.isError ? (
            <ErrorState
              title="Couldn't load trends"
              action={{ label: 'Retry', onClick: () => trendsQuery.refetch() }}
            />
          ) : trendsQuery.data ? (
            <TrendChart
              data={trendsQuery.data}
              granularity={granularity}
              onGranularityChange={setGranularity}
            />
          ) : (
            <TrendChartSkeleton />
          )}
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-1">
          {breakdownQuery.isError ? (
            <ErrorState
              title="Couldn't load the breakdown"
              action={{ label: 'Retry', onClick: () => breakdownQuery.refetch() }}
              className="md:col-span-2 xl:col-span-1"
            />
          ) : breakdownQuery.data ? (
            <>
              <CategoryDonut data={breakdownQuery.data.byCategory} />
              <StatusDonut data={breakdownQuery.data.byStatus} />
            </>
          ) : (
            <>
              <CategoryDonutSkeleton />
              <StatusDonutSkeleton />
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-3">
        <div>
          {breakdownQuery.isError ? (
            <ErrorState
              title="Couldn't load the per-person comparison"
              action={{ label: 'Retry', onClick: () => breakdownQuery.refetch() }}
            />
          ) : breakdownQuery.data ? (
            <UserComparisonChart data={breakdownQuery.data.byUser} />
          ) : (
            <UserComparisonChartSkeleton />
          )}
        </div>
        <div className="xl:col-span-2">
          {topQuery.isError ? (
            <ErrorState
              title="Couldn't load the largest transactions"
              action={{ label: 'Retry', onClick: () => topQuery.refetch() }}
            />
          ) : topQuery.data ? (
            <TopLists data={topQuery.data} />
          ) : (
            <TopListsSkeleton />
          )}
        </div>
      </div>

      <ExportModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        filters={exportFilters}
        filteredTotal={filteredTotal}
        grandTotal={grandTotalQuery.data ?? filteredTotal}
        previewRows={previewQuery.data?.data ?? []}
      />
    </div>
  );
}
