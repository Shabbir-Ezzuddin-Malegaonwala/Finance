import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '@/components/common/Avatar';
import { HelpHint } from '@/components/common/HelpHint';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusChip } from '@/components/feedback/StatusChip';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { TopTransactions, Transaction, TransactionCategory } from '@/types/api';

type TopListDefinition = {
  key: keyof TopTransactions;
  title: string;
  category: TransactionCategory;
  icon: typeof ArrowUpRight;
  testId: string;
  barClass: string;
};

const TOP_LISTS: TopListDefinition[] = [
  {
    key: 'largestRevenue',
    title: 'Largest revenue',
    category: 'Revenue',
    icon: ArrowUpRight,
    testId: 'analytics-top-revenue',
    barClass: 'bg-primary',
  },
  {
    key: 'largestExpenses',
    title: 'Largest expenses',
    category: 'Expense',
    icon: ArrowDownLeft,
    testId: 'analytics-top-expenses',
    barClass: 'bg-accent',
  },
];

function TopList({
  definition,
  transactions,
}: {
  definition: TopListDefinition;
  transactions: Transaction[];
}) {
  const { formatCurrency, formatDate } = usePreferences();
  const Icon = definition.icon;
  const headingId = `${definition.testId}-title`;
  const max = transactions[0]?.amount ?? 0;

  return (
    <section
      data-testid={definition.testId}
      aria-labelledby={headingId}
      className="animate-fade-up flex h-full flex-col rounded-2xl bg-card p-6"
    >
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface">
          <Icon
            className={cn(
              'h-4 w-4',
              definition.category === 'Revenue' ? 'text-primary' : 'text-accent',
            )}
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <h2 id={headingId} className="text-lg font-semibold text-foreground">
              {definition.title}
            </h2>
            <HelpHint
              label={definition.title}
              text="The biggest single transactions in this view."
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Top {transactions.length || 5} in this view
          </p>
        </div>
      </div>

      {transactions.length === 0 ? (
        <EmptyState
          title={`No ${definition.category.toLowerCase()} transactions`}
          description="Nothing matches the current filters."
          className="py-10"
        />
      ) : (
        <ol className="mt-4 space-y-1" aria-label={definition.title}>
          {transactions.map((transaction, index) => (
            <li key={transaction.id} data-testid="analytics-top-item">
              <Link
                to={`/transactions?q=${transaction.id}`}
                aria-label={`${definition.category} of ${formatCurrency(transaction.amount)} by ${transaction.userName}, view transaction`}
                className="group block rounded-xl px-2 py-2.5 transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-muted-foreground"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <Avatar src={transaction.userProfile} name={transaction.userName} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-foreground">
                        {transaction.userName}
                      </span>
                      <span
                        data-testid="analytics-top-amount"
                        className="shrink-0 text-sm font-semibold tabular-nums text-foreground"
                      >
                        {formatCurrency(transaction.amount)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-3">
                      <span className="truncate text-xs text-muted-foreground">
                        {formatDate(transaction.date)}
                      </span>
                      <StatusChip
                        status={transaction.status}
                        className="px-2 py-0 text-[10px] leading-4"
                      />
                    </div>
                  </div>
                </div>
                <div
                  className="ml-8 mt-2 h-1 overflow-hidden rounded-full bg-surface"
                  aria-hidden="true"
                >
                  <div
                    className={cn('h-full rounded-full opacity-80', definition.barClass)}
                    style={{ width: `${max > 0 ? (transaction.amount / max) * 100 : 0}%` }}
                  />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function TopListsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {TOP_LISTS.map((definition) => (
        <Skeleton key={definition.key} className="h-[392px] rounded-2xl" />
      ))}
    </div>
  );
}

export function TopLists({ data }: { data: TopTransactions }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {TOP_LISTS.map((definition) => (
        <TopList key={definition.key} definition={definition} transactions={data[definition.key]} />
      ))}
    </div>
  );
}
