import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HelpHint } from '@/components/common/HelpHint';
import { ErrorState } from '@/components/feedback/ErrorState';
import {
  CategoryBreakdown,
  CategoryBreakdownSkeleton,
} from '@/features/dashboard/CategoryBreakdown';
import { OverviewChart, OverviewChartSkeleton } from '@/features/dashboard/OverviewChart';
import {
  RecentTransactions,
  RecentTransactionsSkeleton,
} from '@/features/dashboard/RecentTransactions';
import { StatCards, StatCardsSkeleton } from '@/features/dashboard/StatCards';
import {
  useBreakdown,
  useRecentTransactions,
  useSummary,
  useTrends,
} from '@/features/dashboard/useAnalytics';
import { useAutoStartTour } from '@/features/onboarding/useAutoStartTour';
import { usePreferences } from '@/features/preferences/usePreferences';
import { FiltersBar } from '@/features/transactions/FiltersBar';
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  parseFilters,
  type Filters,
} from '@/features/transactions/filters';
import { TransactionsTable } from '@/features/transactions/TransactionsTable';
import { useTransactions } from '@/features/transactions/useTransactions';
import type { TrendGranularity } from '@/types/api';

export function DashboardPage() {
  useAutoStartTour('dashboard');
  const { defaultGranularity, pageSize } = usePreferences();
  const [granularity, setGranularity] = useState<TrendGranularity>(defaultGranularity);
  const [searchParams, setSearchParams] = useSearchParams();
  const defaults: Filters = { ...DEFAULT_FILTERS, limit: pageSize };
  const filters = parseFilters(searchParams, defaults);
  const setFilters = (next: Filters) => setSearchParams(filtersToSearchParams(next, defaults));

  const summaryQuery = useSummary();
  const trendsQuery = useTrends(granularity);
  const recentQuery = useRecentTransactions(3);
  const breakdownQuery = useBreakdown();
  const transactionsQuery = useTransactions(filters);

  return (
    <div className="space-y-6">
      {summaryQuery.isError ? (
        <ErrorState
          title="Couldn't load your summary"
          description="Something went wrong loading the stat cards."
          action={{ label: 'Retry', onClick: () => summaryQuery.refetch() }}
        />
      ) : summaryQuery.data ? (
        <StatCards summary={summaryQuery.data} />
      ) : (
        <StatCardsSkeleton />
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {trendsQuery.isError ? (
            <ErrorState
              title="Couldn't load trends"
              action={{ label: 'Retry', onClick: () => trendsQuery.refetch() }}
            />
          ) : trendsQuery.data ? (
            <OverviewChart
              data={trendsQuery.data}
              granularity={granularity}
              onGranularityChange={setGranularity}
            />
          ) : (
            <OverviewChartSkeleton />
          )}
        </div>
        <div className="space-y-6">
          {recentQuery.isError ? (
            <ErrorState
              title="Couldn't load recent transactions"
              action={{ label: 'Retry', onClick: () => recentQuery.refetch() }}
            />
          ) : recentQuery.data ? (
            <RecentTransactions transactions={recentQuery.data.data} />
          ) : (
            <RecentTransactionsSkeleton />
          )}
          {breakdownQuery.isError ? (
            <ErrorState
              title="Couldn't load the breakdown"
              action={{ label: 'Retry', onClick: () => breakdownQuery.refetch() }}
            />
          ) : breakdownQuery.data ? (
            <CategoryBreakdown breakdown={breakdownQuery.data} />
          ) : (
            <CategoryBreakdownSkeleton />
          )}
        </div>
      </div>

      <section data-tour="transactions" className="animate-fade-up rounded-2xl bg-card p-6">
        <FiltersBar
          compact
          filters={filters}
          onFiltersChange={setFilters}
          title={
            <span className="flex items-center gap-2">
              <h2 className="text-[28px] font-bold text-foreground">Transactions</h2>
              <HelpHint
                label="Transactions"
                text="Every transaction. Search, filter by date, sort by clicking a column."
              />
            </span>
          }
        />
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
      </section>
    </div>
  );
}
