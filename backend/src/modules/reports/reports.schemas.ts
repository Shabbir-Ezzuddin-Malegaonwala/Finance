import { z } from 'zod';
import { exportRequestSchema, type ExportRequest } from '../exports/exports.schemas.js';

export const createReportSchema = exportRequestSchema;

export type CreateReportBody = ExportRequest;

export const reportListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type ReportListQuery = z.infer<typeof reportListQuerySchema>;

export const reportIdParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });

export type ReportIdParams = z.infer<typeof reportIdParamsSchema>;
