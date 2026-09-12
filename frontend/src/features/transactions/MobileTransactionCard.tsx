import { Avatar } from '@/components/common/Avatar';
import { StatusChip } from '@/components/feedback/StatusChip';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Transaction } from '@/types/api';

export function MobileTransactionCard({ transaction }: { transaction: Transaction }) {
  const { formatDate, formatSignedAmount } = usePreferences();
  return (
    <div data-testid="transaction-card" className="rounded-2xl bg-card p-4">
      <div className="flex items-center gap-3">
        <Avatar src={transaction.userProfile} name={transaction.userName} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{transaction.userName}</p>
          <p className="text-xs text-muted-foreground">{formatDate(transaction.date)}</p>
        </div>
        <StatusChip status={transaction.status} />
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{transaction.category}</span>
        <span
          data-testid="amount"
          className={cn(
            'font-semibold tabular-nums',
            transaction.category === 'Revenue' ? 'text-primary' : 'text-accent',
          )}
        >
          {formatSignedAmount(transaction.amount, transaction.category)}
        </span>
      </div>
    </div>
  );
}
