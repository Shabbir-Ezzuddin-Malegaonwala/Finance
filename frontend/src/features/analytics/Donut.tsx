import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { TooltipProps } from 'recharts';
import { HelpHint } from '@/components/common/HelpHint';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { toDonutSlices, type DonutInput, type DonutSlice } from '@/features/analytics/donutSlices';

// Two accents only (green, yellow); further slices fade the same two so the palette never grows.
const SLICE_FILLS = [
  'hsl(var(--primary))',
  'hsl(var(--accent))',
  'hsl(var(--primary) / 0.5)',
  'hsl(var(--accent) / 0.5)',
];

const sliceFill = (slice: DonutSlice, index: number) =>
  slice.color || SLICE_FILLS[index % SLICE_FILLS.length]!;

function DonutTooltip({ active, payload }: TooltipProps<number, string>) {
  const { formatCurrency } = usePreferences();
  const slice = payload?.[0]?.payload as DonutSlice | undefined;
  if (!active || !slice) return null;
  return (
    <ChartTooltip
      label={`${slice.label} · ${slice.percent.toFixed(1)}% · ${slice.count} transactions`}
      value={formatCurrency(slice.value)}
    />
  );
}

export function DonutSkeleton() {
  return <Skeleton className="h-[264px] rounded-2xl" />;
}

export function DonutChart({
  entries,
  legendLabel,
  emptyTitle,
}: {
  entries: DonutInput[];
  legendLabel: string;
  emptyTitle: string;
}) {
  const { formatCurrency } = usePreferences();
  const { slices, total, count } = toDonutSlices(entries);

  if (total <= 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description="There are no transactions in this range."
        className="py-10"
      />
    );
  }

  return (
    <div className="mt-4 flex items-center gap-5">
      <div className="relative h-[152px] w-[152px] shrink-0" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={74}
              paddingAngle={3}
              cornerRadius={6}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {slices.map((slice, index) => (
                <Cell key={slice.key} fill={sliceFill(slice, index)} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p
              data-testid="donut-total"
              className="text-[15px] font-semibold leading-tight tabular-nums text-foreground"
            >
              {formatCurrency(total)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{count} txns</p>
          </div>
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-3" aria-label={legendLabel}>
        {slices.map((slice, index) => (
          <li
            key={slice.key}
            data-testid="donut-legend-item"
            data-key={slice.key}
            className="flex items-center gap-3"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: sliceFill(slice, index) }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium text-foreground">{slice.label}</span>
                <span
                  data-testid="donut-legend-percent"
                  className="text-sm font-semibold tabular-nums text-foreground"
                >
                  {slice.percent.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">{formatCurrency(slice.value)}</span>
                <span className="tabular-nums">{slice.count} txns</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${slice.percent}%`, backgroundColor: sliceFill(slice, index) }}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Donut({
  title,
  subtitle,
  entries,
  testId,
  emptyTitle,
  helpText,
}: {
  title: string;
  subtitle: string;
  entries: DonutInput[];
  testId: string;
  emptyTitle: string;
  helpText?: string;
}) {
  const headingId = `${testId}-title`;

  return (
    <section
      data-testid={testId}
      aria-labelledby={headingId}
      className="animate-fade-up rounded-2xl bg-card p-6"
    >
      <div className="flex items-center gap-1.5">
        <h2 id={headingId} className="text-lg font-semibold text-foreground">
          {title}
        </h2>
        {helpText ? <HelpHint label={title} text={helpText} /> : null}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      <DonutChart entries={entries} legendLabel={`${title} legend`} emptyTitle={emptyTitle} />
    </section>
  );
}
