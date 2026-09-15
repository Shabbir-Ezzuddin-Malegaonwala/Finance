import { Link } from 'react-router-dom';
import { HelpHint } from '@/components/common/HelpHint';
import { Skeleton } from '@/components/ui/skeleton';
import { DonutChart } from '@/features/analytics/Donut';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Breakdown } from '@/types/api';

export function CategoryBreakdownSkeleton() {
  return <Skeleton className="h-[340px] rounded-2xl" />;
}

export function CategoryBreakdown({ breakdown }: { breakdown: Breakdown }) {
  const { formatCurrency } = usePreferences();

  return (
    <section
      data-testid="dashboard-breakdown"
      data-tour="breakdown"
      aria-labelledby="dashboard-breakdown-title"
      className="animate-fade-up rounded-2xl bg-card p-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h2 id="dashboard-breakdown-title" className="text-lg font-semibold text-foreground">
            Breakdown
          </h2>
          <HelpHint
            label="Breakdown"
            text="How the total splits: revenue vs expense, paid vs pending."
          />
        </div>
        <Link to="/analytics" className="text-sm font-medium text-primary hover:underline">
          See analytics
        </Link>
      </div>

      <DonutChart
        legendLabel="Breakdown by category"
        emptyTitle="No breakdown yet"
        entries={[...breakdown.byCategory]
          .sort((a, b) => Number(b.category === 'Revenue') - Number(a.category === 'Revenue'))
          .map((row) => ({
            key: row.category,
            label: row.category,
            value: row.total,
            count: row.count,
            color: row.category === 'Revenue' ? 'hsl(var(--primary))' : 'hsl(var(--accent))',
          }))}
      />

      {breakdown.byStatus.length > 0 ? (
        <dl
          aria-label="Breakdown by status"
          className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4"
        >
          {breakdown.byStatus.map((row) => (
            <div key={row.status} data-testid="dashboard-breakdown-status" data-key={row.status}>
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    row.status === 'Paid' ? 'bg-primary' : 'bg-accent',
                  )}
                  aria-hidden="true"
                />
                {row.status}
              </dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(row.total)}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  {row.count} txns
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
