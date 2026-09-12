import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seed } from '../src/scripts/seed.js';
import { bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';
import {
  fixtureRows,
  round2,
  rowsBetween,
  sumAmounts,
  type FixtureRow,
} from './helpers/fixture.js';

const app = createApp();

useTestDb();

const periodSummary = (rows: FixtureRow[]) => {
  const revenue = sumAmounts(rows.filter((row) => row.category === 'Revenue'));
  const expenses = sumAmounts(rows.filter((row) => row.category === 'Expense'));
  const paidRevenue = sumAmounts(
    rows.filter((row) => row.category === 'Revenue' && row.status === 'Paid'),
  );
  const paidExpenses = sumAmounts(
    rows.filter((row) => row.category === 'Expense' && row.status === 'Paid'),
  );
  return {
    balance: round2(paidRevenue - paidExpenses),
    revenue,
    expenses,
    savings: round2(revenue - expenses),
  };
};

const monthKey = (date: Date) => date.toISOString().slice(0, 7);

describe('analytics', () => {
  let accessToken: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken } = await loginAsAnalyst(app));
  });

  it('summary totals equal the hand-computed fixture sums', async () => {
    const response = await request(app).get('/api/analytics/summary').set(bearer(accessToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      ...periodSummary(fixtureRows),
      pendingRevenue: sumAmounts(
        fixtureRows.filter((row) => row.category === 'Revenue' && row.status === 'Pending'),
      ),
      pendingExpenses: sumAmounts(
        fixtureRows.filter((row) => row.category === 'Expense' && row.status === 'Pending'),
      ),
      transactionCount: fixtureRows.length,
      previousPeriod: null,
    });
  });

  it('trends return contiguous monthly periods with zero-filled gaps', async () => {
    const sparseRows = fixtureRows.filter((row) => row.amount >= 3500);
    const response = await request(app)
      .get('/api/analytics/trends')
      .set(bearer(accessToken))
      .query({ granularity: 'month', amountMin: 3500 });

    const first = new Date(Math.min(...sparseRows.map((row) => row.date.getTime())));
    const last = new Date(Math.max(...sparseRows.map((row) => row.date.getTime())));
    const expected = [];
    for (
      let cursor = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
      cursor <= last;
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    ) {
      const monthRows = sparseRows.filter((row) => monthKey(row.date) === monthKey(cursor));
      const revenue = sumAmounts(monthRows.filter((row) => row.category === 'Revenue'));
      const expenses = sumAmounts(monthRows.filter((row) => row.category === 'Expense'));
      expected.push({
        period: monthKey(cursor),
        revenue,
        expenses,
        net: round2(revenue - expenses),
      });
    }

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(expected);
    expect(expected.length).toBeGreaterThan(
      new Set(sparseRows.map((row) => monthKey(row.date))).size,
    );
  });

  it('breakdown counts and totals match the fixture aggregates', async () => {
    const response = await request(app).get('/api/analytics/breakdown').set(bearer(accessToken));
    const byGroup = <Key extends 'category' | 'status'>(key: Key, value: FixtureRow[Key]) =>
      fixtureRows.filter((row) => row[key] === value);
    const userIds = [...new Set(fixtureRows.map((row) => row.userId))].sort();
    const userNames: Record<string, string> = {
      user_001: 'Aarav Mehta',
      user_002: 'Priya Nair',
      user_003: 'Rohan Iyer',
      user_004: 'Sara Khan',
    };

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      byCategory: ['Expense', 'Revenue'].map((category) => ({
        category,
        total: sumAmounts(byGroup('category', category as FixtureRow['category'])),
        count: byGroup('category', category as FixtureRow['category']).length,
      })),
      byStatus: ['Paid', 'Pending'].map((status) => ({
        status,
        total: sumAmounts(byGroup('status', status as FixtureRow['status'])),
        count: byGroup('status', status as FixtureRow['status']).length,
      })),
      byUser: userIds.map((userId) => {
        const userRows = fixtureRows.filter((row) => row.userId === userId);
        const revenue = sumAmounts(userRows.filter((row) => row.category === 'Revenue'));
        const expenses = sumAmounts(userRows.filter((row) => row.category === 'Expense'));
        return {
          userId,
          userName: userNames[userId],
          revenue,
          expenses,
          paidRevenue: sumAmounts(
            userRows.filter((row) => row.category === 'Revenue' && row.status === 'Paid'),
          ),
          paidExpenses: sumAmounts(
            userRows.filter((row) => row.category === 'Expense' && row.status === 'Paid'),
          ),
          pendingRevenue: sumAmounts(
            userRows.filter((row) => row.category === 'Revenue' && row.status === 'Pending'),
          ),
          pendingExpenses: sumAmounts(
            userRows.filter((row) => row.category === 'Expense' && row.status === 'Pending'),
          ),
          net: round2(revenue - expenses),
          count: userRows.length,
        };
      }),
    });
  });

  it('respects filters so a userId filter only aggregates that user', async () => {
    const response = await request(app)
      .get('/api/analytics/summary')
      .set(bearer(accessToken))
      .query({ userId: 'user_003', status: 'Paid' });
    const userRows = fixtureRows.filter(
      (row) => row.userId === 'user_003' && row.status === 'Paid',
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      ...periodSummary(userRows),
      transactionCount: userRows.length,
    });
  });

  it('previousPeriod is null without a date filter and correct with one', async () => {
    const unfiltered = await request(app).get('/api/analytics/summary').set(bearer(accessToken));
    const march = await request(app)
      .get('/api/analytics/summary')
      .set(bearer(accessToken))
      .query({ dateFrom: '2024-03-01', dateTo: '2024-03-31' });
    const marchRows = rowsBetween(fixtureRows, Date.UTC(2024, 2, 1), Date.UTC(2024, 3, 1));
    const previousRows = rowsBetween(fixtureRows, Date.UTC(2024, 0, 30), Date.UTC(2024, 2, 1));

    expect(unfiltered.body.data.previousPeriod).toBeNull();
    expect(march.body.data).toMatchObject({
      ...periodSummary(marchRows),
      transactionCount: marchRows.length,
      previousPeriod: periodSummary(previousRows),
    });
    expect(previousRows.length).toBeGreaterThan(0);
  });

  it('top returns at most limit revenue and expense transactions sorted by amount desc', async () => {
    const response = await request(app)
      .get('/api/analytics/top')
      .set(bearer(accessToken))
      .query({ limit: 3 });
    const expectedRevenue = fixtureRows
      .filter((row) => row.category === 'Revenue')
      .sort((left, right) => right.amount - left.amount || left.id - right.id)
      .slice(0, 3)
      .map((row) => row.id);
    const expectedExpenses = fixtureRows
      .filter((row) => row.category === 'Expense')
      .sort((left, right) => right.amount - left.amount || left.id - right.id)
      .slice(0, 3)
      .map((row) => row.id);

    const largestRevenue = response.body.data.largestRevenue as { id: number }[];
    const largestExpenses = response.body.data.largestExpenses as { id: number }[];
    expect(response.status).toBe(200);
    expect(largestRevenue).toHaveLength(3);
    expect(largestExpenses).toHaveLength(3);
    expect(largestRevenue.map((row) => row.id)).toEqual(expectedRevenue);
    expect(largestExpenses.map((row) => row.id)).toEqual(expectedExpenses);
  });

  it('top respects filters and defaults to a limit of 5', async () => {
    const response = await request(app)
      .get('/api/analytics/top')
      .set(bearer(accessToken))
      .query({ userId: 'user_002' });
    const expectedRevenue = fixtureRows
      .filter((row) => row.category === 'Revenue' && row.userId === 'user_002')
      .sort((left, right) => right.amount - left.amount || left.id - right.id)
      .slice(0, 5)
      .map((row) => row.id);

    const largestRevenue = response.body.data.largestRevenue as { id: number; userId: string }[];
    expect(response.status).toBe(200);
    expect(largestRevenue.length).toBeLessThanOrEqual(5);
    expect(largestRevenue.map((row) => row.id)).toEqual(expectedRevenue);
    expect(largestRevenue.every((row) => row.userId === 'user_002')).toBe(true);
  });
});
