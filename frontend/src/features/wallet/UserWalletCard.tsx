import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '@/components/common/Avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { BreakdownByUser } from '@/types/api';

export function UserWalletCardSkeleton() {
  return <Skeleton className="h-[248px] rounded-2xl" />;
}

export function UserWalletCard({ user, avatarUrl }: { user: BreakdownByUser; avatarUrl?: string }) {
  const { formatCurrency, formatInteger } = usePreferences();
  const pending = user.pendingRevenue - user.pendingExpenses;
  const transactionsHref = `/transactions?userId=${encodeURIComponent(user.userId)}`;

  return (
    <article
      data-testid="wallet-user-card"
      data-user-id={user.userId}
      aria-labelledby={`wallet-user-${user.userId}`}
      className="animate-fade-up flex flex-col rounded-2xl bg-card p-6"
    >
      <div className="flex items-center gap-3">
        <Avatar src={avatarUrl} name={user.userName} size={48} />
        <div className="min-w-0 flex-1">
          <h3
            id={`wallet-user-${user.userId}`}
            className="truncate text-base font-semibold text-foreground"
          >
            {user.userName}
          </h3>
          <p className="text-xs text-muted-foreground">
            <span data-testid="wallet-user-count">{formatInteger(user.count)}</span>{' '}
            {user.count === 1 ? 'transaction' : 'transactions'}
          </p>
        </div>
      </div>

      <p className="mt-5 text-xs font-medium text-muted-foreground">Net</p>
      <p
        data-testid="wallet-user-net"
        className={cn(
          'mt-0.5 text-[26px] font-semibold leading-tight tabular-nums',
          user.net >= 0 ? 'text-primary' : 'text-accent',
        )}
      >
        {formatCurrency(user.net)}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4 text-xs">
        <div>
          <dt className="text-muted-foreground">Revenue</dt>
          <dd data-testid="wallet-user-revenue" className="mt-0.5 font-semibold tabular-nums">
            {formatCurrency(user.revenue)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Expenses</dt>
          <dd data-testid="wallet-user-expenses" className="mt-0.5 font-semibold tabular-nums">
            {formatCurrency(user.expenses)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Pending</dt>
          <dd data-testid="wallet-user-pending" className="mt-0.5 font-semibold tabular-nums">
            {formatCurrency(pending)}
          </dd>
        </div>
      </dl>

      <Link
        to={transactionsHref}
        className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline"
      >
        View transactions
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">for {user.userName}</span>
      </Link>
    </article>
  );
}
