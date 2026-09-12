import type { FilterQuery } from 'mongoose';
import { findUserNames } from '../auth/user.model.js';
import {
  TransactionModel,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionStatus,
} from '../transactions/transaction.model.js';
import { buildTransactionFilter, utcDayStart } from '../transactions/transactions.query.js';
import type { TransactionFilters } from '../transactions/transactions.schemas.js';
import { toTransactionView } from '../transactions/transactions.service.js';
import type { TopQuery, TrendGranularity, TrendsQuery } from './analytics.schemas.js';

type SummaryTotals = {
  revenue: number;
  expenses: number;
  pendingRevenue: number;
  pendingExpenses: number;
  paidRevenue: number;
  paidExpenses: number;
  transactionCount: number;
};

type TrendBucket = { _id: Date; revenue: number; expenses: number };

type BreakdownFacets = {
  byCategory: { _id: TransactionCategory; total: number; count: number }[];
  byStatus: { _id: TransactionStatus; total: number; count: number }[];
  byUser: {
    _id: string;
    revenue: number;
    expenses: number;
    paidRevenue: number;
    paidExpenses: number;
    pendingRevenue: number;
    pendingExpenses: number;
    count: number;
  }[];
};

const DAY_MS = 86_400_000;

const EMPTY_TOTALS: SummaryTotals = {
  revenue: 0,
  expenses: 0,
  pendingRevenue: 0,
  pendingExpenses: 0,
  paidRevenue: 0,
  paidExpenses: 0,
  transactionCount: 0,
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const sumWhere = (category: TransactionCategory, status?: TransactionStatus) => ({
  $sum: {
    $cond: [
      status
        ? { $and: [{ $eq: ['$category', category] }, { $eq: ['$status', status] }] }
        : { $eq: ['$category', category] },
      '$amount',
      0,
    ],
  },
});

const sumTotals = async (filter: FilterQuery<TransactionRecord>): Promise<SummaryTotals> => {
  const [totals] = await TransactionModel.aggregate<SummaryTotals>([
    { $match: filter },
    {
      $group: {
        _id: null,
        revenue: sumWhere('Revenue'),
        expenses: sumWhere('Expense'),
        pendingRevenue: sumWhere('Revenue', 'Pending'),
        pendingExpenses: sumWhere('Expense', 'Pending'),
        paidRevenue: sumWhere('Revenue', 'Paid'),
        paidExpenses: sumWhere('Expense', 'Paid'),
        transactionCount: { $sum: 1 },
      },
    },
  ]);
  return totals ?? EMPTY_TOTALS;
};

const toPeriodSummary = (totals: SummaryTotals) => ({
  balance: round2(totals.paidRevenue - totals.paidExpenses),
  revenue: round2(totals.revenue),
  expenses: round2(totals.expenses),
  savings: round2(totals.revenue - totals.expenses),
});

const previousDateWindow = (dateFrom: Date | undefined, dateTo: Date | undefined) => {
  if (!dateFrom) return null;
  const windowStart = utcDayStart(dateFrom).getTime();
  const windowEnd = utcDayStart(dateTo ?? new Date()).getTime();
  const windowDays = (windowEnd - windowStart) / DAY_MS + 1;
  return {
    dateFrom: new Date(windowStart - windowDays * DAY_MS),
    dateTo: new Date(windowStart - DAY_MS),
  };
};

export const getSummary = async (filters: TransactionFilters) => {
  const userNames = await findUserNames();
  const totals = await sumTotals(buildTransactionFilter(filters, userNames));
  const previousWindow = previousDateWindow(filters.dateFrom, filters.dateTo);
  const previousTotals =
    previousWindow &&
    (await sumTotals(buildTransactionFilter({ ...filters, ...previousWindow }, userNames)));
  return {
    ...toPeriodSummary(totals),
    pendingRevenue: round2(totals.pendingRevenue),
    pendingExpenses: round2(totals.pendingExpenses),
    transactionCount: totals.transactionCount,
    previousPeriod: previousTotals ? toPeriodSummary(previousTotals) : null,
  };
};

const nextPeriodStart = (periodStart: Date, granularity: TrendGranularity) => {
  if (granularity === 'month') {
    return new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 1));
  }
  return new Date(periodStart.getTime() + (granularity === 'week' ? 7 : 1) * DAY_MS);
};

const periodLabel = (periodStart: Date, granularity: TrendGranularity) => {
  if (granularity === 'month') return periodStart.toISOString().slice(0, 7);
  if (granularity === 'day') return periodStart.toISOString().slice(0, 10);
  const thursday = new Date(periodStart.getTime() + 3 * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  const dayOfYear = (thursday.getTime() - Date.UTC(isoYear, 0, 1)) / DAY_MS + 1;
  return `${isoYear}-W${String(Math.ceil(dayOfYear / 7)).padStart(2, '0')}`;
};

export const getTrends = async (query: TrendsQuery) => {
  const { granularity, ...filters } = query;
  const userNames = await findUserNames();
  const buckets = await TransactionModel.aggregate<TrendBucket>([
    { $match: buildTransactionFilter(filters, userNames) },
    {
      $group: {
        _id: { $dateTrunc: { date: '$date', unit: granularity, startOfWeek: 'monday' } },
        revenue: sumWhere('Revenue'),
        expenses: sumWhere('Expense'),
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const firstBucket = buckets[0];
  const lastBucket = buckets[buckets.length - 1];
  if (!firstBucket || !lastBucket) return [];
  const bucketsByStart = new Map(buckets.map((bucket) => [bucket._id.getTime(), bucket]));
  const trend = [];
  for (
    let periodStart = firstBucket._id;
    periodStart <= lastBucket._id;
    periodStart = nextPeriodStart(periodStart, granularity)
  ) {
    const bucket = bucketsByStart.get(periodStart.getTime());
    const revenue = round2(bucket?.revenue ?? 0);
    const expenses = round2(bucket?.expenses ?? 0);
    trend.push({
      period: periodLabel(periodStart, granularity),
      revenue,
      expenses,
      net: round2(revenue - expenses),
    });
  }
  return trend;
};

export const getBreakdown = async (filters: TransactionFilters) => {
  const userNames = await findUserNames();
  const groupTotal = { total: { $sum: '$amount' }, count: { $sum: 1 } };
  const [facets] = await TransactionModel.aggregate<BreakdownFacets>([
    { $match: buildTransactionFilter(filters, userNames) },
    {
      $facet: {
        byCategory: [{ $group: { _id: '$category', ...groupTotal } }, { $sort: { _id: 1 } }],
        byStatus: [{ $group: { _id: '$status', ...groupTotal } }, { $sort: { _id: 1 } }],
        byUser: [
          {
            $group: {
              _id: '$userId',
              revenue: sumWhere('Revenue'),
              expenses: sumWhere('Expense'),
              paidRevenue: sumWhere('Revenue', 'Paid'),
              paidExpenses: sumWhere('Expense', 'Paid'),
              pendingRevenue: sumWhere('Revenue', 'Pending'),
              pendingExpenses: sumWhere('Expense', 'Pending'),
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);
  return {
    byCategory: (facets?.byCategory ?? []).map((row) => ({
      category: row._id,
      total: round2(row.total),
      count: row.count,
    })),
    byStatus: (facets?.byStatus ?? []).map((row) => ({
      status: row._id,
      total: round2(row.total),
      count: row.count,
    })),
    byUser: (facets?.byUser ?? []).map((row) => ({
      userId: row._id,
      userName: userNames.get(row._id) ?? row._id,
      revenue: round2(row.revenue),
      expenses: round2(row.expenses),
      paidRevenue: round2(row.paidRevenue),
      paidExpenses: round2(row.paidExpenses),
      pendingRevenue: round2(row.pendingRevenue),
      pendingExpenses: round2(row.pendingExpenses),
      net: round2(row.revenue - row.expenses),
      count: row.count,
    })),
  };
};

export const getTop = async (query: TopQuery) => {
  const { limit, ...filters } = query;
  const userNames = await findUserNames();
  const filter = buildTransactionFilter(filters, userNames);
  const [largestRevenue, largestExpenses] = await Promise.all([
    TransactionModel.find({ ...filter, category: 'Revenue' })
      .sort({ amount: -1, id: 1 })
      .limit(limit)
      .lean(),
    TransactionModel.find({ ...filter, category: 'Expense' })
      .sort({ amount: -1, id: 1 })
      .limit(limit)
      .lean(),
  ]);
  return {
    largestRevenue: largestRevenue.map((row) => toTransactionView(row, userNames)),
    largestExpenses: largestExpenses.map((row) => toTransactionView(row, userNames)),
  };
};
