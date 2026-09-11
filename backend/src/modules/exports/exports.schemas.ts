import { z } from 'zod';
import { CSV_COLUMNS } from '../../lib/csv.js';
import {
  transactionFilterShape,
  transactionSortShape,
  validateFilterRanges,
} from '../transactions/transactions.schemas.js';

const exportFiltersSchema = z
  .object({ ...transactionFilterShape, ...transactionSortShape })
  .superRefine(validateFilterRanges);

export const exportRequestSchema = z.object({
  columns: z
    .array(z.enum(CSV_COLUMNS))
    .max(CSV_COLUMNS.length)
    .refine((columns) => new Set(columns).size === columns.length, {
      message: 'columns must not repeat',
    }),
  filters: exportFiltersSchema.default({}),
  filename: z.string().max(100).optional(),
});

export type ExportRequest = z.infer<typeof exportRequestSchema>;
