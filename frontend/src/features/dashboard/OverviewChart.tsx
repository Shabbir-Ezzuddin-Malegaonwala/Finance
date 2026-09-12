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
import { HelpHint } from '@/components/common/HelpHint';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { usePreferences } from '@/features/preferences/usePreferences';
import { formatAxisCurrency, formatTrendPeriod, formatTrendPeriodFull } from '@/lib/format';
import { TREND_GRANULARITY_LABELS, type TrendGranularity, type TrendPoint } from '@/types/api';

const GRANULARITIES = Object.keys(TREND_GRANULARITY_LABELS) as TrendGranularity[];

function OverviewTooltip({ active, payload, label }: TooltipProps<number, string>) {
  const { formatCurrency } = usePreferences();
  const series = payload?.[0];
  if (!active || !series || typeof label !== 'string') return null;
  return (
    <ChartTooltip
      label={`${series.name} · ${formatTrendPeriodFull(label)}`}
      value={formatCurrency(Number(series.value ?? 0))}
    />
  );
}

export function OverviewChartSkeleton() {
  return <Skeleton className="h-[360px] rounded-2xl" />;
}

export function OverviewChart({
  data,
  granularity,
  onGranularityChange,
}: {
  data: TrendPoint[];
  granularity: TrendGranularity;
  onGranularityChange: (granularity: TrendGranularity) => void;
}) {
  return (
    <div
      data-testid="overview-chart"
      data-tour="overview"
      className="animate-fade-up rounded-2xl bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <h2 className="text-lg font-semibold text-foreground">Overview</h2>
          <HelpHint
            label="Overview"
            text="Income and expenses over time. Hover for exact amounts."
          />
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              Income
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
            <SelectTrigger className="w-32 rounded-full border-transparent bg-surface">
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

      <div className="mt-6 h-[320px]">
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
              content={<OverviewTooltip />}
              cursor={{ stroke: 'hsl(var(--primary))', strokeDasharray: '4 4' }}
            />
            <Line
              name="Income"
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
    </div>
  );
}
