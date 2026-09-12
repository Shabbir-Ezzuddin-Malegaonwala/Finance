import { describe, expect, it } from 'vitest';
import { splitPaidPending } from '@/features/wallet/PaidPendingCard';
import { mockSummary } from '@/test/mocks/handlers';

describe('splitPaidPending', () => {
  it('derives paid and pending figures from the summary fields', () => {
    expect(splitPaidPending(mockSummary())).toEqual({
      paidRevenue: 26320.13,
      paidExpenses: 14474.46,
      pendingRevenue: 1000,
      pendingExpenses: 500,
      cashInHand: 12345.67,
      pendingNet: 500,
      projected: 12845.67,
    });
  });

  it('reconciles: cash in hand plus pending net equals savings (revenue minus expenses)', () => {
    const summary = mockSummary({
      revenue: 5000,
      expenses: 3200,
      pendingRevenue: 1200,
      pendingExpenses: 700,
      balance: 5000 - 1200 - (3200 - 700),
      savings: 5000 - 3200,
    });
    const split = splitPaidPending(summary);
    expect(split.cashInHand).toBe(1300);
    expect(split.pendingNet).toBe(500);
    expect(split.projected).toBe(summary.savings);
  });
});
