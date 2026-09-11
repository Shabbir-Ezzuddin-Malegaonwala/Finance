import type { FilterQuery } from 'mongoose';
import type { TransactionRecord } from './transaction.model.js';
import type {
  SortOrder,
  TransactionFilters,
  TransactionSortField,
} from './transactions.schemas.js';

export type UserNames = Map<string, string>;

export type TransactionSort = Record<string, 1 | -1>;

const DAY_MS = 86_400_000;

export const utcDayStart = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildSearchAlternatives = (
  q: string,
  userNames: UserNames,
): FilterQuery<TransactionRecord>[] => {
  const pattern = new RegExp(escapeRegex(q), 'i');
  const matchedUserIds = [...userNames]
    .filter(([, name]) => pattern.test(name))
    .map(([userId]) => userId);
  const alternatives: FilterQuery<TransactionRecord>[] = [
    { userId: pattern },
    { category: pattern },
    { status: pattern },
    { userId: { $in: matchedUserIds } },
  ];
  const numericQuery = Number(q);
  if (Number.isFinite(numericQuery))
    alternatives.push({ id: numericQuery }, { amount: numericQuery });
  return alternatives;
};

export const buildTransactionFilter = (
  filters: TransactionFilters,
  userNames: UserNames,
): FilterQuery<TransactionRecord> => {
  const filter: FilterQuery<TransactionRecord> = {};
  if (filters.category) filter.category = { $in: filters.category };
  if (filters.status) filter.status = { $in: filters.status };
  if (filters.userId) filter.userId = { $in: filters.userId };
  if (filters.dateFrom || filters.dateTo) {
    filter.date = {
      ...(filters.dateFrom && { $gte: utcDayStart(filters.dateFrom) }),
      ...(filters.dateTo && { $lte: new Date(utcDayStart(filters.dateTo).getTime() + DAY_MS - 1) }),
    };
  }
  if (filters.amountMin !== undefined || filters.amountMax !== undefined) {
    filter.amount = {
      ...(filters.amountMin !== undefined && { $gte: filters.amountMin }),
      ...(filters.amountMax !== undefined && { $lte: filters.amountMax }),
    };
  }
  if (filters.q) filter.$or = buildSearchAlternatives(filters.q, userNames);
  return filter;
};

export const buildTransactionSort = (
  sort: TransactionSortField,
  order: SortOrder,
): TransactionSort => {
  const direction = order === 'asc' ? 1 : -1;
  return sort === 'id' ? { id: direction } : { [sort]: direction, id: direction };
};
