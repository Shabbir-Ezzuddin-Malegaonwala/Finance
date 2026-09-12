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

export const topQuerySchema = z
  .object({ ...transactionFilterShape, limit: z.coerce.number().int().min(1).max(10).default(5) })
  .superRefine(validateFilterRanges);

export type TopQuery = z.infer<typeof topQuerySchema>;
