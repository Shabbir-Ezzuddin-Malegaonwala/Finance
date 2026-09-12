import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { formatAxisCurrency, formatTrendPeriod, formatTrendPeriodFull } from '@/lib/format';
import { TREND_GRANULARITY_LABELS, type TrendGranularity, type TrendPoint } from '@/types/api';

const GRANULARITIES = Object.keys(TREND_GRANULARITY_LABELS) as TrendGranularity[];

function TrendTooltip({ active, payload, label }: TooltipProps<number, string>) {
  const { formatCurrency } = usePreferences();
  const point = payload?.[0]?.payload as TrendPoint | undefined;
  if (!active || !point || typeof label !== 'string') return null;
  return (
    <ChartTooltip
      label={`${formatTrendPeriodFull(label)} · ${formatCurrency(point.revenue)} in · ${formatCurrency(point.expenses)} out`}
      value={`${point.net >= 0 ? '+' : '−'}${formatCurrency(Math.abs(point.net))}`}
    />
  );
}

export function TrendChartSkeleton() {
  return <Skeleton className="h-[392px] rounded-2xl" />;
}

export function TrendChart({
  data,
  granularity,
  onGranularityChange,
}: {
  data: TrendPoint[];
  granularity: TrendGranularity;
  onGranularityChange: (granularity: TrendGranularity) => void;
}) {
  const { formatCurrency } = usePreferences();

  return (
    <section
      data-testid="analytics-trend"
      aria-labelledby="analytics-trend-title"
      className="animate-fade-up flex h-full flex-col rounded-2xl bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="analytics-trend-title" className="text-lg font-semibold text-foreground">
            Revenue vs expenses
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Hover a point for the net for that period
          </p>
        </div>
        <div className="flex items-center gap-4">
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
          <Select
            value={granularity}
            onValueChange={(value) => onGranularityChange(value as TrendGranularity)}
          >
            <SelectTrigger
              aria-label="Granularity"
              data-testid="analytics-granularity"
              className="w-32 rounded-full border-transparent bg-surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GRANULARITIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {TREND_GRANULARITY_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No trend to chart"
          description="There are no transactions in this range."
        />
      ) : (
        <>
          <div className="mt-6 h-[300px]" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ left: 0, right: 16, top: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="4 8" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="period"
                  tickFormatter={formatTrendPeriod}
                  interval={data.length > 31 ? 'preserveStartEnd' : 0}
                  minTickGap={16}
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
                  content={<TrendTooltip />}
                  cursor={{ stroke: 'hsl(var(--primary))', strokeDasharray: '4 4' }}
                />
                <Line
                  name="Revenue"
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 6, fill: 'hsl(var(--primary))', stroke: '#fff', strokeWidth: 2 }}
                />
                <Line
                  name="Expenses"
                  type="monotone"
                  dataKey="expenses"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 6, fill: 'hsl(var(--accent))', stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <table className="sr-only">
            <caption>Revenue and expenses by period</caption>
            <thead>
              <tr>
                <th scope="col">Period</th>
                <th scope="col">Revenue</th>
                <th scope="col">Expenses</th>
                <th scope="col">Net</th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr
                  key={point.period}
                  data-testid="analytics-trend-point"
                  data-period={point.period}
                >
                  <th scope="row">{formatTrendPeriodFull(point.period)}</th>
                  <td>{formatCurrency(point.revenue)}</td>
                  <td>{formatCurrency(point.expenses)}</td>
                  <td>{formatCurrency(point.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
