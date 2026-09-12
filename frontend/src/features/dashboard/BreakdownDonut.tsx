import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { TooltipProps } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { formatCurrency } from '@/lib/format';
import type { Breakdown } from '@/types/api';

const SLICE_COLOR: Record<string, string> = {
  Revenue: 'hsl(var(--primary))',
  Expense: 'hsl(var(--accent))',
};

function BreakdownTooltip({ active, payload }: TooltipProps<number, string>) {
  const slice = payload?.[0];
  if (!active || !slice) return null;
  return (
    <ChartTooltip label={String(slice.name)} value={formatCurrency(Number(slice.value ?? 0))} />
  );
}

export function BreakdownDonutSkeleton() {
  return <Skeleton className="h-[360px] rounded-2xl" />;
}

export function BreakdownDonut({ breakdown }: { breakdown: Breakdown }) {
  const total = breakdown.byCategory.reduce((sum, slice) => sum + slice.total, 0);

  return (
    <div data-testid="breakdown-donut" className="animate-fade-up rounded-2xl bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground">Category Breakdown</h2>
      <div className="mt-4 flex flex-col items-center gap-8 sm:flex-row">
        <div className="relative h-[220px] w-[220px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={breakdown.byCategory}
                dataKey="total"
                nameKey="category"
                innerRadius={70}
                outerRadius={100}
                paddingAngle={4}
                stroke="none"
              >
                {breakdown.byCategory.map((slice) => (
                  <Cell key={slice.category} fill={SLICE_COLOR[slice.category]} />
                ))}
              </Pie>
              <Tooltip content={<BreakdownTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="text-center">
              <p className="text-xs font-medium text-muted-foreground">Total volume</p>
              <p className="text-xl font-semibold tabular-nums text-foreground">
                {formatCurrency(total)}
              </p>
            </div>
          </div>
        </div>
        <ul className="w-full max-w-xs space-y-3 sm:max-w-none sm:flex-1">
          {breakdown.byCategory.map((slice) => (
            <li key={slice.category} className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: SLICE_COLOR[slice.category] }}
                  aria-hidden="true"
                />
                {slice.category}
              </span>
              <span className="font-medium tabular-nums text-foreground">
                {formatCurrency(slice.total)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
