import type { CsvRow } from '../../lib/csv.js';
import { exportNoColumns } from '../../lib/errors.js';
import { findUserNames } from '../auth/user.model.js';
import { TransactionModel } from '../transactions/transaction.model.js';
import {
  buildTransactionFilter,
  buildTransactionSort,
} from '../transactions/transactions.query.js';
import { toTransactionView, type TransactionView } from '../transactions/transactions.service.js';
import type { ExportRequest } from './exports.schemas.js';

const DEFAULT_FILENAME = 'transactions';

const toCsvRow = (transaction: TransactionView): CsvRow => ({
  id: String(transaction.id),
  date: transaction.date.toISOString(),
  amount: transaction.amount.toFixed(2),
  category: transaction.category,
  status: transaction.status,
  userId: transaction.userId,
  userName: transaction.userName,
});

export const prepareExport = async (request: ExportRequest) => {
  if (request.columns.length === 0) throw exportNoColumns();
  const { sort, order, ...filters } = request.filters;
  const userNames = await findUserNames();
  const filter = buildTransactionFilter(filters, userNames);
  const rowCount = await TransactionModel.countDocuments(filter);
  const rows = TransactionModel.find(filter)
    .sort(buildTransactionSort(sort, order))
    .lean()
    .cursor()
    .map((transaction) => toCsvRow(toTransactionView(transaction, userNames)));
  const safeName = request.filename?.replace(/[^A-Za-z0-9_-]/g, '') || DEFAULT_FILENAME;
  return { filename: `${safeName}.csv`, rowCount, rows };
};
