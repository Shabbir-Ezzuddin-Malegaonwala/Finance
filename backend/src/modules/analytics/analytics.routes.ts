import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { transactionFilterSchema } from '../transactions/transactions.schemas.js';
import {
  breakdownHandler,
  summaryHandler,
  topHandler,
  trendsHandler,
} from './analytics.controller.js';
import { topQuerySchema, trendsQuerySchema } from './analytics.schemas.js';

export const analyticsRouter = Router();

analyticsRouter.get('/summary', validate('query', transactionFilterSchema), summaryHandler);
analyticsRouter.get('/trends', validate('query', trendsQuerySchema), trendsHandler);
analyticsRouter.get('/breakdown', validate('query', transactionFilterSchema), breakdownHandler);
analyticsRouter.get('/top', validate('query', topQuerySchema), topHandler);
