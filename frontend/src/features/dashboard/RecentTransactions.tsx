import { Link } from 'react-router-dom';
import { Avatar } from '@/components/common/Avatar';
import { HelpHint } from '@/components/common/HelpHint';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Transaction } from '@/types/api';

export function RecentTransactionsSkeleton() {
  return <Skeleton className="h-[300px] rounded-2xl" />;
}

export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  const { formatSignedAmount } = usePreferences();
  return (
    <div
      data-testid="recent-transactions"
      data-tour="recent"
      className="animate-fade-up rounded-2xl bg-card p-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h2 className="text-lg font-semibold text-foreground">Recent Transaction</h2>
          <HelpHint label="Recent Transaction" text="The latest movements of money." />
        </div>
        <Link to="/transactions" className="text-sm font-medium text-primary hover:underline">
          See all
        </Link>
      </div>

      {transactions.length === 0 ? (
        <EmptyState title="No transactions yet" description="Seed the database to see activity." />
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {transactions.map((transaction) => (
            <li key={transaction.id} className="flex items-center gap-3 py-4">
              <Avatar src={transaction.userProfile} name={transaction.userName} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  {transaction.category === 'Revenue' ? 'Transfer from' : 'Transfer to'}
                </p>
                <p className="truncate text-sm font-medium text-foreground">
                  {transaction.userName}
                </p>
              </div>
              <span
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  transaction.category === 'Revenue' ? 'text-primary' : 'text-accent',
                )}
              >
                {formatSignedAmount(transaction.amount, transaction.category)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
