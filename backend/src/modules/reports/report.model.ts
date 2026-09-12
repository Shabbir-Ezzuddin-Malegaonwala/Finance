import { Schema, model } from 'mongoose';
import type { CsvColumn } from '../../lib/csv.js';
import type { ExportRequest } from '../exports/exports.schemas.js';

export const REPORT_STATUSES = ['generating', 'ready', 'failed'] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type ReportRecord = {
  userId: string;
  filename: string;
  status: ReportStatus;
  columns: CsvColumn[];
  filters: ExportRequest['filters'];
  rowCount: number | null;
  sizeBytes: number | null;
  csv: Buffer | null;
  error: string | null;
  createdAt: Date;
  completedAt: Date | null;
};

const reportSchema = new Schema<ReportRecord>(
  {
    userId: { type: String, required: true },
    filename: { type: String, required: true },
    status: { type: String, enum: REPORT_STATUSES, required: true },
    columns: { type: [String], required: true },
    filters: { type: Schema.Types.Mixed, required: true },
    rowCount: { type: Number, default: null },
    sizeBytes: { type: Number, default: null },
    csv: { type: Buffer, default: null },
    error: { type: String, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

reportSchema.index({ userId: 1, createdAt: -1 });

export const ReportModel = model<ReportRecord>('Report', reportSchema);
