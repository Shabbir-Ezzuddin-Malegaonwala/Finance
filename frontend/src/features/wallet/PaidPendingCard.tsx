import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TooltipProps } from 'recharts';
import { HelpHint } from '@/components/common/HelpHint';
import { ChartTooltip } from '@/components/charts/ChartTooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Summary } from '@/types/api';

type PaidPendingSplit = {
  paidRevenue: number;
  paidExpenses: number;
  pendingRevenue: number;
  pendingExpenses: number;
  cashInHand: number;
  pendingNet: number;
  projected: number;
};

/** Everything the card shows is derivable from the summary; `balance` is already paid-only. */
export function splitPaidPending(summary: Summary): PaidPendingSplit {
  const paidRevenue = summary.revenue - summary.pendingRevenue;
  const paidExpenses = summary.expenses - summary.pendingExpenses;
  const pendingNet = summary.pendingRevenue - summary.pendingExpenses;
  return {
    paidRevenue,
    paidExpenses,
    pendingRevenue: summary.pendingRevenue,
    pendingExpenses: summary.pendingExpenses,
    cashInHand: summary.balance,
    pendingNet,
    projected: summary.balance + pendingNet,
  };
}

type SplitRow = { label: 'Revenue' | 'Expenses'; paid: number; pending: number };

function PaidPendingTooltip({ active, payload, label }: TooltipProps<number, string>) {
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

export function PaidPendingCardSkeleton() {
  return <Skeleton className="h-[220px] rounded-2xl" />;
}

export function PaidPendingCard({ summary }: { summary: Summary }) {
  const { formatCurrency } = usePreferences();
  const split = splitPaidPending(summary);
  const rows: SplitRow[] = [
    { label: 'Revenue', paid: split.paidRevenue, pending: split.pendingRevenue },
    { label: 'Expenses', paid: split.paidExpenses, pending: split.pendingExpenses },
  ];

  return (
    <section
      data-testid="wallet-paid-pending"
      aria-labelledby="wallet-paid-pending-title"
      className="animate-fade-up flex h-full flex-col rounded-2xl bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <h2 id="wallet-paid-pending-title" className="text-lg font-semibold text-foreground">
            Paid vs Pending
          </h2>
          <HelpHint
            label="Paid vs Pending"
            text="Receivable = revenue not yet paid to you; Payable = expenses not yet paid out."
          />
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            Paid
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
            Pending
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Cash in hand</p>
          <p
            data-testid="wallet-paid"
            className="mt-1 text-[28px] font-semibold leading-tight tabular-nums text-primary"
          >
            {formatCurrency(split.cashInHand)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Received {formatCurrency(split.paidRevenue)} · Spent{' '}
            {formatCurrency(split.paidExpenses)}
          </p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Pending</p>
          <p
            data-testid="wallet-pending"
            className={cn(
              'mt-1 text-[28px] font-semibold leading-tight tabular-nums',
              split.pendingNet >= 0 ? 'text-accent' : 'text-destructive',
            )}
          >
            {formatCurrency(split.pendingNet)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Receivable {formatCurrency(split.pendingRevenue)} · Payable{' '}
            {formatCurrency(split.pendingExpenses)}
          </p>
        </div>
      </div>

      <div className="mt-5 h-[96px]" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            barSize={14}
            margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="label"
              axisLine={false}
              tickLine={false}
              width={64}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            />
            <Tooltip
              content={<PaidPendingTooltip />}
              shared={false}
              cursor={{ fill: 'hsl(var(--surface))' }}
            />
            <Bar
              name="Paid"
              dataKey="paid"
              stackId="split"
              fill="hsl(var(--primary))"
              radius={[999, 0, 0, 999]}
            />
            <Bar
              name="Pending"
              dataKey="pending"
              stackId="split"
              fill="hsl(var(--accent))"
              radius={[0, 999, 999, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-auto border-t border-border pt-4 text-xs text-muted-foreground">
        Projected balance once everything clears{' '}
        <span data-testid="wallet-projected" className="font-semibold tabular-nums text-foreground">
          {formatCurrency(split.projected)}
        </span>
      </p>
    </section>
  );
}
