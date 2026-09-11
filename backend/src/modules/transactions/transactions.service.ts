import { transactionNotFound } from '../../lib/errors.js';
import { clampPage, toSkip } from '../../lib/pagination.js';
import { findUserNames, UserModel } from '../auth/user.model.js';
import { TransactionModel, type TransactionRecord } from './transaction.model.js';
import {
  buildTransactionFilter,
  buildTransactionSort,
  type UserNames,
} from './transactions.query.js';
import type { TransactionListQuery } from './transactions.schemas.js';

export type TransactionView = TransactionRecord & { userName: string };

export const toTransactionView = (
  transaction: TransactionRecord,
  userNames: UserNames,
): TransactionView => ({
  id: transaction.id,
  date: transaction.date,
  amount: transaction.amount,
  category: transaction.category,
  status: transaction.status,
  userId: transaction.userId,
  userName: userNames.get(transaction.userId) ?? transaction.userId,
  userProfile: transaction.userProfile,
});

export const listTransactions = async (query: TransactionListQuery) => {
  const { page, limit, sort, order, ...filters } = query;
  const userNames = await findUserNames();
  const filter = buildTransactionFilter(filters, userNames);
  const sortSpec = buildTransactionSort(sort, order);
  const [total, requestedRows] = await Promise.all([
    TransactionModel.countDocuments(filter),
    TransactionModel.find(filter).sort(sortSpec).skip(toSkip(page, limit)).limit(limit).lean(),
  ]);
  const window = clampPage(page, limit, total);
  const rows =
    window.page === page
      ? requestedRows
      : await TransactionModel.find(filter).sort(sortSpec).skip(window.skip).limit(limit).lean();
  return {
    data: rows.map((row) => toTransactionView(row, userNames)),
    meta: { page: window.page, limit, total, totalPages: window.totalPages, sort, order, filters },
  };
};

export const getTransaction = async (id: number): Promise<TransactionView> => {
  const [transaction, userNames] = await Promise.all([
    TransactionModel.findOne({ id }).lean(),
    findUserNames(),
  ]);
  if (!transaction) throw transactionNotFound(id);
  return toTransactionView(transaction, userNames);
};

export const listTransactionUsers = async () => {
  const users = await UserModel.find({ role: 'member' }, { userId: 1, name: 1, avatarUrl: 1 })
    .sort({ userId: 1 })
    .lean();
  return users.map((user) => ({ userId: user.userId, name: user.name, avatarUrl: user.avatarUrl }));
};
