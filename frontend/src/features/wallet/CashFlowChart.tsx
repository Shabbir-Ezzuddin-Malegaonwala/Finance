import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { HelpHint } from '@/components/common/HelpHint';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { formatAxisCurrency, formatTrendPeriod, formatTrendPeriodFull } from '@/lib/format';
import type { TrendPoint } from '@/types/api';

const POSITIVE_FILL = 'hsl(var(--primary))';
const NEGATIVE_FILL = 'hsl(var(--accent))';

function CashFlowTooltip({ active, payload, label }: TooltipProps<number, string>) {
  const { formatCurrency } = usePreferences();
  const point = payload?.[0]?.payload as TrendPoint | undefined;
  if (!active || !point || typeof label !== 'string') return null;
  return (
    <ChartTooltip
      label={`${formatTrendPeriodFull(label)} · ${formatCurrency(point.revenue)} in · ${formatCurrency(point.expenses)} out`}
      value={formatCurrency(point.net)}
    />
  );
}

export function CashFlowChartSkeleton() {
  return <Skeleton className="h-[360px] rounded-2xl" />;
}

export function CashFlowChart({ data }: { data: TrendPoint[] }) {
  const { formatCurrency } = usePreferences();

  return (
    <section
      data-testid="cash-flow-chart"
      aria-labelledby="cash-flow-title"
      className="animate-fade-up rounded-2xl bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 id="cash-flow-title" className="text-lg font-semibold text-foreground">
              Net cash flow
            </h2>
            <HelpHint
              label="Net cash flow"
              text="Each month: revenue minus expenses. Green above zero, yellow below."
            />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">Revenue minus expenses, by month</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            Positive month
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
            Negative month
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No cash flow to chart"
          description="There are no transactions in this range."
        />
      ) : (
        <>
          <div className="mt-6 h-[300px]" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ left: 0, right: 16, top: 8 }} barCategoryGap="30%">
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
                  width={56}
                />
                <ReferenceLine y={0} stroke="hsl(var(--border))" />
                <Tooltip content={<CashFlowTooltip />} cursor={{ fill: 'hsl(var(--surface))' }} />
                <Bar name="Net" dataKey="net" radius={[6, 6, 6, 6]} maxBarSize={40}>
                  {data.map((point) => (
                    <Cell
                      key={point.period}
                      fill={point.net >= 0 ? POSITIVE_FILL : NEGATIVE_FILL}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <table className="sr-only">
            <caption>Net cash flow by period</caption>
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
                <tr key={point.period} data-testid="cash-flow-point" data-period={point.period}>
                  <th scope="row">{formatTrendPeriodFull(point.period)}</th>
                  <td>{formatCurrency(point.revenue)}</td>
                  <td>{formatCurrency(point.expenses)}</td>
                  <td data-testid="cash-flow-net">{formatCurrency(point.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
