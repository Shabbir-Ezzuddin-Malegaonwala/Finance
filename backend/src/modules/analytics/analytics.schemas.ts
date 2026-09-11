import { z } from 'zod';
import {
  transactionFilterShape,
  validateFilterRanges,
} from '../transactions/transactions.schemas.js';

export const TREND_GRANULARITIES = ['month', 'week', 'day'] as const;

export type TrendGranularity = (typeof TREND_GRANULARITIES)[number];

export const trendsQuerySchema = z
  .object({ ...transactionFilterShape, granularity: z.enum(TREND_GRANULARITIES).default('month') })
  .superRefine(validateFilterRanges);

export type TrendsQuery = z.infer<typeof trendsQuerySchema>;
