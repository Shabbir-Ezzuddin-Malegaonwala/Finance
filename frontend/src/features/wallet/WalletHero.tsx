import { ArrowDownRight, ArrowUpRight, Wallet } from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { deltaPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Summary } from '@/types/api';

export function WalletHeroSkeleton() {
  return <Skeleton className="h-[220px] rounded-2xl" />;
}

export function WalletHero({ summary }: { summary: Summary }) {
  const { formatCurrency, formatInteger } = usePreferences();
  const previous = summary.previousPeriod?.balance;
  const delta = previous !== undefined ? deltaPercent(summary.balance, previous) : null;

  return (
    <section
      data-testid="wallet-hero"
      aria-labelledby="wallet-hero-title"
      className="animate-fade-up relative flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-card p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,rgba(31,203,79,0.22),transparent)]"
      />
      <div className="flex items-center gap-4">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[rgba(31,203,79,0.12)]">
          <Wallet className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-center gap-1">
            <p id="wallet-hero-title" className="text-sm font-medium text-muted-foreground">
              Balance
            </p>
            <HelpHint label="Balance" text="Received minus spent — paid transactions only." />
          </div>
          <p
            data-testid="wallet-balance"
            className="mt-1 text-[36px] font-semibold leading-tight tabular-nums text-foreground"
          >
            {formatCurrency(summary.balance)}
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
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">Paid revenue minus paid expenses</p>
          )}
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-border pt-4">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Revenue</dt>
          <dd
            data-testid="wallet-revenue"
            className="mt-1 text-sm font-semibold tabular-nums text-primary"
          >
            {formatCurrency(summary.revenue)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Expenses</dt>
          <dd
            data-testid="wallet-expenses"
            className="mt-1 text-sm font-semibold tabular-nums text-accent"
          >
            {formatCurrency(summary.expenses)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Transactions</dt>
          <dd
            data-testid="wallet-count"
            className="mt-1 text-sm font-semibold tabular-nums text-foreground"
          >
            {formatInteger(summary.transactionCount)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
