import { asyncHandler } from '../../middleware/errorHandler.js';
import type { CreateReportBody, ReportIdParams, ReportListQuery } from './reports.schemas.js';
import {
  createReport,
  deleteReport,
  getReport,
  getReportForDownload,
  listReports,
} from './reports.service.js';

export const createReportHandler = asyncHandler<never, CreateReportBody>(async (req, res) => {
  res.status(201).json({ data: await createReport(req.user.id, req.body) });
});

export const listReportsHandler = asyncHandler<ReportListQuery>(async (req, res) => {
  res.json(await listReports(req.user.id, req.query));
});

export const getReportHandler = asyncHandler<never, never, ReportIdParams>(async (req, res) => {
  res.json({ data: await getReport(req.user.id, req.params.id) });
});

export const downloadReportHandler = asyncHandler<never, never, ReportIdParams>(
  async (req, res) => {
    const { filename, rowCount, csv } = await getReportForDownload(req.user.id, req.params.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Row-Count', String(rowCount));
    res.send(csv);
  },
);

export const deleteReportHandler = asyncHandler<never, never, ReportIdParams>(async (req, res) => {
  await deleteReport(req.user.id, req.params.id);
  res.status(204).end();
});
