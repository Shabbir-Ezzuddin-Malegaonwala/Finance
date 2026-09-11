import { asyncHandler } from '../../middleware/errorHandler.js';
import type { TransactionFilters } from '../transactions/transactions.schemas.js';
import type { TrendsQuery } from './analytics.schemas.js';
import { getBreakdown, getSummary, getTrends } from './analytics.service.js';

export const summaryHandler = asyncHandler<TransactionFilters>(async (req, res) => {
  res.json({ data: await getSummary(req.query) });
});

export const trendsHandler = asyncHandler<TrendsQuery>(async (req, res) => {
  res.json({ data: await getTrends(req.query) });
});

export const breakdownHandler = asyncHandler<TransactionFilters>(async (req, res) => {
  res.json({ data: await getBreakdown(req.query) });
});
