import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  getTransactionHandler,
  listTransactionsHandler,
  listTransactionUsersHandler,
} from './transactions.controller.js';
import { transactionIdParamsSchema, transactionListQuerySchema } from './transactions.schemas.js';

export const transactionsRouter = Router();

transactionsRouter.get('/', validate('query', transactionListQuerySchema), listTransactionsHandler);
transactionsRouter.get('/users', listTransactionUsersHandler);
transactionsRouter.get(
  '/:id',
  validate('params', transactionIdParamsSchema),
  getTransactionHandler,
);
