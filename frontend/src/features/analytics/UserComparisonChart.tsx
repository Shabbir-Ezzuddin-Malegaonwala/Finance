import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TooltipProps } from 'recharts';
import { HelpHint } from '@/components/common/HelpHint';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { formatAxisCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { BreakdownByUser } from '@/types/api';

/** "Aarav Mehta" → "Aarav" so four names fit on a narrow axis. */
function firstName(name: string) {
  return name.split(/\s+/)[0] ?? name;
}

function UserTooltip({ active, payload, label }: TooltipProps<number, string>) {
  const { formatCurrency } = usePreferences();
  const series = payload?.[0];
  if (!active || !series || typeof label !== 'string') return null;
  return (
    <ChartTooltip
      label={`${label} · ${series.name}`}
      value={formatCurrency(Number(series.value ?? 0))}
    />
  );
}

export function UserComparisonChartSkeleton() {
  return <Skeleton className="h-[392px] rounded-2xl" />;
}

export function UserComparisonChart({ data }: { data: BreakdownByUser[] }) {
  const { formatCurrency } = usePreferences();

  return (
    <section
      data-testid="analytics-users"
      aria-labelledby="analytics-users-title"
      className="animate-fade-up flex h-full flex-col rounded-2xl bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 id="analytics-users-title" className="text-lg font-semibold text-foreground">
              By person
            </h2>
            <HelpHint label="By person" text="Revenue vs expenses per person." />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">Revenue vs expenses per person</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
            Expenses
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No one has transactions"
          description="There are no transactions in this range."
        />
      ) : (
        <>
          <div className="mt-6 h-[240px]" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }} barGap={4}>
                <CartesianGrid vertical={false} strokeDasharray="4 8" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="userName"
                  tickFormatter={firstName}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                  tickFormatter={formatAxisCurrency}
                  width={48}
                />
                <Tooltip
                  content={<UserTooltip />}
                  shared={false}
                  cursor={{ fill: 'hsl(var(--surface))' }}
                />
                <Bar
                  name="Revenue"
                  dataKey="revenue"
                  fill="hsl(var(--primary))"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  name="Expenses"
                  dataKey="expenses"
                  fill="hsl(var(--accent))"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <ul
            className="mt-4 divide-y divide-border border-t border-border"
            aria-label="Net by person"
          >
            {data.map((user) => (
              <li
                key={user.userId}
                data-testid="analytics-user-row"
                data-user-id={user.userId}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-[7rem] truncate text-foreground">{user.userName}</span>
                <span className="flex items-center gap-3 tabular-nums">
                  <span className="sr-only">Revenue</span>
                  <span className="text-primary">{formatCurrency(user.revenue)}</span>
                  <span className="sr-only">Expenses</span>
                  <span className="text-accent">{formatCurrency(user.expenses)}</span>
                  <span className="sr-only">Net</span>
                  <span
                    data-testid="analytics-user-net"
                    className={cn(
                      'min-w-[6.5rem] text-right font-semibold',
                      user.net >= 0 ? 'text-foreground' : 'text-destructive',
                    )}
                  >
                    {formatCurrency(user.net)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
