import { useMemo } from 'react';
import { HelpHint } from '@/components/common/HelpHint';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useBreakdown, useSummary, useTrends } from '@/features/dashboard/useAnalytics';
import { useTransactionUsers } from '@/features/transactions/useTransactions';
import { CashFlowChart, CashFlowChartSkeleton } from '@/features/wallet/CashFlowChart';
import { PaidPendingCard, PaidPendingCardSkeleton } from '@/features/wallet/PaidPendingCard';
import { UserWalletCard, UserWalletCardSkeleton } from '@/features/wallet/UserWalletCard';
import { WalletHero, WalletHeroSkeleton } from '@/features/wallet/WalletHero';

const USER_CARD_PLACEHOLDERS = [0, 1, 2, 3];

export function WalletPage() {
  const summaryQuery = useSummary();
  const trendsQuery = useTrends('month');
  const breakdownQuery = useBreakdown();
  // Avatars are not part of the breakdown; the cards fall back to initials if this is unavailable.
  const usersQuery = useTransactionUsers();

  const avatarByUserId = useMemo(
    () => new Map((usersQuery.data ?? []).map((user) => [user.userId, user.avatarUrl])),
    [usersQuery.data],
  );

  const isEmpty = summaryQuery.data?.transactionCount === 0;

  return (
    <div className="space-y-6">
      {summaryQuery.isError ? (
        <ErrorState
          title="Couldn't load your wallet"
          description="Something went wrong loading the balance and paid vs pending split."
          action={{ label: 'Retry', onClick: () => summaryQuery.refetch() }}
        />
      ) : summaryQuery.data ? (
        isEmpty ? (
          <EmptyState
            title="No transactions yet"
            description="Your wallet fills in as soon as transactions are recorded."
          />
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-5">
            <div className="xl:col-span-2">
              <WalletHero summary={summaryQuery.data} />
            </div>
            <div className="xl:col-span-3">
              <PaidPendingCard summary={summaryQuery.data} />
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2">
            <WalletHeroSkeleton />
          </div>
          <div className="xl:col-span-3">
            <PaidPendingCardSkeleton />
          </div>
        </div>
      )}

      {trendsQuery.isError ? (
        <ErrorState
          title="Couldn't load cash flow"
          action={{ label: 'Retry', onClick: () => trendsQuery.refetch() }}
        />
      ) : trendsQuery.data ? (
        <CashFlowChart data={trendsQuery.data} />
      ) : (
        <CashFlowChartSkeleton />
      )}

      <section aria-labelledby="wallet-people-title">
        <div className="mb-4 flex items-center gap-1.5">
          <h2 id="wallet-people-title" className="text-lg font-semibold text-foreground">
            Wallets by person
          </h2>
          <HelpHint label="Wallets by person" text="Each person's revenue, expenses and net." />
        </div>
        {breakdownQuery.isError ? (
          <ErrorState
            title="Couldn't load per-person wallets"
            action={{ label: 'Retry', onClick: () => breakdownQuery.refetch() }}
          />
        ) : breakdownQuery.data ? (
          breakdownQuery.data.byUser.length === 0 ? (
            <EmptyState
              title="No one has transactions yet"
              description="Per-person wallets appear once transactions are recorded."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {breakdownQuery.data.byUser.map((user) => (
                <UserWalletCard
                  key={user.userId}
                  user={user}
                  avatarUrl={avatarByUserId.get(user.userId)}
                />
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {USER_CARD_PLACEHOLDERS.map((index) => (
              <UserWalletCardSkeleton key={index} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
