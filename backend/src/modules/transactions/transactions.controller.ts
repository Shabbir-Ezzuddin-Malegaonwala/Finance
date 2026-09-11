import { asyncHandler } from '../../middleware/errorHandler.js';
import type { TransactionIdParams, TransactionListQuery } from './transactions.schemas.js';
import { getTransaction, listTransactions, listTransactionUsers } from './transactions.service.js';

export const listTransactionsHandler = asyncHandler<TransactionListQuery>(async (req, res) => {
  res.json(await listTransactions(req.query));
});

export const getTransactionHandler = asyncHandler<never, never, TransactionIdParams>(
  async (req, res) => {
    res.json({ data: await getTransaction(req.params.id) });
  },
);

export const listTransactionUsersHandler = asyncHandler(async (_req, res) => {
  res.json({ data: await listTransactionUsers() });
});
