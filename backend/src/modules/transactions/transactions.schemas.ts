import { z } from 'zod';
import { TRANSACTION_CATEGORIES, TRANSACTION_STATUSES } from './transaction.model.js';

export const TRANSACTION_SORT_FIELDS = [
  'date',
  'amount',
  'category',
  'status',
  'userId',
  'id',
] as const;

export type TransactionSortField = (typeof TRANSACTION_SORT_FIELDS)[number];
export type SortOrder = 'asc' | 'desc';

const isoDate = z
  .union([z.string().date(), z.string().datetime({ offset: true })])
  .transform((value) => new Date(value));

const commaList = <Item extends z.ZodTypeAny>(itemSchema: Item) =>
  z
    .string()
    .transform((list) =>
      list
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    )
    .pipe(z.array(itemSchema).min(1));

const optionalNumber = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().finite().min(0).optional(),
);

export const transactionFilterShape = {
  q: z.string().trim().max(100).optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  amountMin: optionalNumber,
  amountMax: optionalNumber,
  category: commaList(z.enum(TRANSACTION_CATEGORIES)).optional(),
  status: commaList(z.enum(TRANSACTION_STATUSES)).optional(),
  userId: commaList(z.string().max(50)).optional(),
};

export const transactionSortShape = {
  sort: z.enum(TRANSACTION_SORT_FIELDS).default('date'),
  order: z.enum(['asc', 'desc']).default('desc'),
};

type FilterRanges = { dateFrom?: Date; dateTo?: Date; amountMin?: number; amountMax?: number };

export const validateFilterRanges = (filters: FilterRanges, ctx: z.RefinementCtx) => {
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dateFrom'],
      message: 'dateFrom must be <= dateTo',
    });
  }
  if (
    filters.amountMin !== undefined &&
    filters.amountMax !== undefined &&
    filters.amountMin > filters.amountMax
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['amountMin'],
      message: 'amountMin must be <= amountMax',
    });
  }
};

export const transactionFilterSchema = z
  .object(transactionFilterShape)
  .superRefine(validateFilterRanges);

export const transactionListQuerySchema = z
  .object({
    ...transactionFilterShape,
    ...transactionSortShape,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  })
  .superRefine(validateFilterRanges);

export const transactionIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export type TransactionFilters = z.infer<typeof transactionFilterSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type TransactionIdParams = z.infer<typeof transactionIdParamsSchema>;
