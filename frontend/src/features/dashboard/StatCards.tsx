import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeDollarSign,
  CircleDollarSign,
  CreditCard,
  Wallet,
} from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { deltaPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PeriodTotals, Summary } from '@/types/api';

type StatKey = keyof PeriodTotals;

type StatDefinition = {
  key: StatKey;
  label: string;
  icon: typeof Wallet;
  testId: string;
  help: string;
};

const STAT_DEFINITIONS: StatDefinition[] = [
  {
    key: 'balance',
    label: 'Balance',
    icon: Wallet,
    testId: 'stat-balance',
    help: 'Money received minus money paid — only transactions marked Paid.',
  },
  {
    key: 'revenue',
    label: 'Revenue',
    icon: BadgeDollarSign,
    testId: 'stat-revenue',
    help: 'Everything the company earned (paid and pending).',
  },
  {
    key: 'expenses',
    label: 'Expenses',
    icon: CreditCard,
    testId: 'stat-expenses',
    help: 'Everything the company spent (paid and pending).',
  },
  {
    key: 'savings',
    label: 'Savings',
    icon: CircleDollarSign,
    testId: 'stat-savings',
    help: 'Revenue minus expenses, including what is still pending.',
  },
];

function useAnimatedNumber(target: number) {
  const [value, setValue] = useState(0);
  const previousTarget = useRef(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setValue(target);
      previousTarget.current = target;
      return;
    }
    const controls = animate(previousTarget.current, target, {
      duration: 0.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: setValue,
    });
    previousTarget.current = target;
    return () => controls.stop();
  }, [target]);

  return value;
}

function StatCard({ definition, summary }: { definition: StatDefinition; summary: Summary }) {
  const { formatCurrency } = usePreferences();
  const target = summary[definition.key];
  const animated = useAnimatedNumber(target);
  const previous = summary.previousPeriod?.[definition.key];
  const delta = previous !== undefined ? deltaPercent(target, previous) : null;
  const Icon = definition.icon;

  return (
    <div
      data-testid={definition.testId}
      className="animate-fade-up flex items-center gap-4 rounded-2xl bg-card p-6"
    >
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[rgba(31,203,79,0.12)]">
        <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
      </div>
      <div>
        <div className="flex items-center gap-1">
          <p className="text-sm font-medium text-muted-foreground">{definition.label}</p>
          <HelpHint label={definition.label} text={definition.help} />
        </div>
        <p className="mt-1 text-[28px] font-semibold leading-tight tabular-nums text-foreground">
          {formatCurrency(animated)}
        </p>
        {delta !== null ? (
          <p
            className={cn(
              'mt-1 inline-flex items-center gap-1 text-xs font-medium',
              delta >= 0 ? 'text-primary' : 'text-accent',
            )}
          >
            {delta >= 0 ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {Math.abs(delta).toFixed(1)}% vs previous period
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function StatCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {STAT_DEFINITIONS.map((definition) => (
        <Skeleton key={definition.key} className="h-[86px] rounded-2xl" />
      ))}
    </div>
  );
}

export function StatCards({ summary }: { summary: Summary }) {
  return (
    <div data-tour="stat-cards" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {STAT_DEFINITIONS.map((definition) => (
        <StatCard key={definition.key} definition={definition} summary={summary} />
      ))}
    </div>
  );
}
