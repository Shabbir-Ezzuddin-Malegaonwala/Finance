import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeDollarSign,
  CircleDollarSign,
  CreditCard,
  Minus,
  Wallet,
} from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { deltaPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PeriodTotals, Summary } from '@/types/api';

type KpiKey = keyof PeriodTotals;

type KpiDefinition = {
  key: KpiKey;
  label: string;
  icon: typeof Wallet;
  /** Whether a rise in this figure is good news — colours the delta. */
  risingIsGood: boolean;
};

const KPI_HELP_TEXT =
  'Same totals as the dashboard for the selected filters; the small arrow compares with the previous period of the same length.';

const KPI_DEFINITIONS: KpiDefinition[] = [
  { key: 'balance', label: 'Balance', icon: Wallet, risingIsGood: true },
  { key: 'revenue', label: 'Revenue', icon: BadgeDollarSign, risingIsGood: true },
  { key: 'expenses', label: 'Expenses', icon: CreditCard, risingIsGood: false },
  { key: 'savings', label: 'Savings', icon: CircleDollarSign, risingIsGood: true },
];

type KpiDelta = { absolute: number; percent: number | null };

/** Δ vs the previous period; `percent` is null when the previous value is 0 (no meaningful ratio). */
function kpiDelta(current: number, previous: number): KpiDelta {
  return { absolute: current - previous, percent: deltaPercent(current, previous) };
}

function DeltaBadge({ delta, risingIsGood }: { delta: KpiDelta; risingIsGood: boolean }) {
  const { formatCurrency } = usePreferences();
  const direction = delta.absolute > 0 ? 'up' : delta.absolute < 0 ? 'down' : 'flat';
  const favorable = direction === 'flat' ? null : (direction === 'up') === risingIsGood;
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  const headline =
    delta.percent === null
      ? `${delta.absolute >= 0 ? '+' : '−'}${formatCurrency(Math.abs(delta.absolute))}`
      : `${Math.abs(delta.percent).toFixed(1)}%`;

  return (
    <p
      data-testid="kpi-delta"
      data-direction={direction}
      className={cn(
        'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        favorable === null && 'bg-surface text-muted-foreground',
        favorable === true && 'bg-primary/15 text-primary',
        favorable === false && 'bg-destructive/15 text-destructive',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{direction === 'flat' ? 'Unchanged' : direction}</span>
      {headline}
      <span className="font-normal text-muted-foreground">vs previous period</span>
    </p>
  );
}

function KpiCard({ definition, summary }: { definition: KpiDefinition; summary: Summary }) {
  const { formatCurrency } = usePreferences();
  const value = summary[definition.key];
  const previous = summary.previousPeriod?.[definition.key];
  const delta = previous === undefined ? null : kpiDelta(value, previous);
  const Icon = definition.icon;

  return (
    <div
      data-testid={`kpi-${definition.key}`}
      className="animate-fade-up flex items-start gap-4 rounded-2xl bg-card p-6"
    >
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[rgba(31,203,79,0.12)]">
        <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <p className="text-sm font-medium text-muted-foreground">{definition.label}</p>
          <HelpHint label={definition.label} text={KPI_HELP_TEXT} />
        </div>
        <p
          data-testid="kpi-value"
          className="mt-1 whitespace-nowrap text-[clamp(18px,1.6vw,26px)] font-semibold leading-tight tabular-nums text-foreground"
        >
          {formatCurrency(value)}
        </p>
        {delta ? (
          <DeltaBadge delta={delta} risingIsGood={definition.risingIsGood} />
        ) : (
          <p className="mt-1.5 text-xs text-muted-foreground">Pick a date range to compare</p>
        )}
      </div>
    </div>
  );
}

export function KpiRowSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {KPI_DEFINITIONS.map((definition) => (
        <Skeleton key={definition.key} className="h-[110px] rounded-2xl" />
      ))}
    </div>
  );
}

export function KpiRow({ summary }: { summary: Summary }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {KPI_DEFINITIONS.map((definition) => (
        <KpiCard key={definition.key} definition={definition} summary={summary} />
      ))}
    </div>
  );
}
