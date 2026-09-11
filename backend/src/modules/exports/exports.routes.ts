import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { exportTransactionsHandler } from './exports.controller.js';
import { exportRequestSchema } from './exports.schemas.js';

export const exportsRouter = Router();

exportsRouter.post(
  '/transactions',
  validate('body', exportRequestSchema),
  exportTransactionsHandler,
);
