import mongoose from 'mongoose';
import { pipeline } from 'node:stream/promises';
import { Writable } from 'node:stream';
import { createCsvStream, type CsvColumn, type CsvRow } from '../../lib/csv.js';
import { AppError, reportNotFound, reportNotReady, reportTooLarge } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { isDbOutage } from '../../middleware/errorHandler.js';
import { clampPage } from '../../lib/pagination.js';
import { prepareExport } from '../exports/exports.service.js';
import {
  createReportNotification,
  deleteReportNotification,
} from '../notifications/notifications.service.js';
import { ReportModel, type ReportRecord, type ReportStatus } from './report.model.js';
import type { CreateReportBody, ReportListQuery } from './reports.schemas.js';

const MAX_REPORT_BYTES = 15 * 1024 * 1024;

export type PublicReport = {
  id: string;
  filename: string;
  status: ReportStatus;
  columns: CsvColumn[];
  filters: ReportRecord['filters'];
  rowCount: number | null;
  sizeBytes: number | null;
  createdAt: Date;
  completedAt: Date | null;
  error: string | null;
};

type ReportSummary = Omit<ReportRecord, 'csv'> & { _id: unknown };

const toPublicReport = (report: ReportSummary): PublicReport => ({
  id: String(report._id),
  filename: report.filename,
  status: report.status,
  columns: report.columns,
  filters: report.filters,
  rowCount: report.rowCount,
  sizeBytes: report.sizeBytes,
  createdAt: report.createdAt,
  completedAt: report.completedAt,
  error: report.error,
});

const buildCsvBuffer = async (
  rows: AsyncIterable<CsvRow> | NodeJS.ReadableStream,
  columns: CsvColumn[],
): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const collector = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_REPORT_BYTES) {
        callback(reportTooLarge());
        return;
      }
      chunks.push(chunk);
      callback();
    },
  });
  await pipeline(rows, createCsvStream(columns), collector);
  return Buffer.concat(chunks);
};

export const createReport = async (
  userId: string,
  request: CreateReportBody,
): Promise<PublicReport> => {
  const prepared = await prepareExport(request);
  let status: ReportStatus = 'ready';
  let csv: Buffer | null = null;
  let sizeBytes: number | null = null;
  let error: string | null = null;

  try {
    csv = await buildCsvBuffer(prepared.rows, request.columns);
    sizeBytes = csv.byteLength;
  } catch (caught) {
    if (isDbOutage(caught)) throw caught;
    if (caught instanceof AppError) throw caught;
    logger.error({ err: caught }, 'Report CSV generation failed');
    status = 'failed';
    csv = null;
    error = 'CSV generation failed';
  }

  const report = await ReportModel.create({
    userId,
    filename: prepared.filename,
    status,
    columns: request.columns,
    filters: request.filters,
    rowCount: status === 'ready' ? prepared.rowCount : null,
    sizeBytes,
    csv,
    error,
    completedAt: new Date(),
  });

  if (status === 'ready') {
    await createReportNotification(userId, String(report._id), report.filename, prepared.rowCount);
  }
  return toPublicReport(report.toObject());
};

export const listReports = async (userId: string, query: ReportListQuery) => {
  const filter = { userId };
  const total = await ReportModel.countDocuments(filter);
  const window = clampPage(query.page, query.limit, total);
  const rows = await ReportModel.find(filter, { csv: 0 })
    .sort({ createdAt: -1 })
    .skip(window.skip)
    .limit(query.limit)
    .lean();
  return {
    data: rows.map(toPublicReport),
    meta: { page: window.page, limit: query.limit, total, totalPages: window.totalPages },
  };
};

export const getReport = async (userId: string, id: string): Promise<PublicReport> => {
  if (!mongoose.isValidObjectId(id)) throw reportNotFound(id);
  const report = await ReportModel.findOne({ _id: id, userId }, { csv: 0 }).lean();
  if (!report) throw reportNotFound(id);
  return toPublicReport(report);
};

const toBuffer = (value: unknown): Buffer | null => {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  const binary = value as { buffer?: Buffer };
  return binary.buffer ? Buffer.from(binary.buffer) : null;
};

export const getReportForDownload = async (userId: string, id: string) => {
  if (!mongoose.isValidObjectId(id)) throw reportNotFound(id);
  const report = await ReportModel.findOne({ _id: id, userId }).lean();
  if (!report) throw reportNotFound(id);
  const csv = toBuffer(report.csv);
  if (report.status !== 'ready' || !csv) throw reportNotReady();
  return { filename: report.filename, rowCount: report.rowCount ?? 0, csv };
};

export const deleteReport = async (userId: string, id: string): Promise<void> => {
  if (!mongoose.isValidObjectId(id)) throw reportNotFound(id);
  const result = await ReportModel.deleteOne({ _id: id, userId });
  if (result.deletedCount === 0) throw reportNotFound(id);
  await deleteReportNotification(id);
};
