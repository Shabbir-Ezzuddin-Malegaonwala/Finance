import { pipeline } from 'node:stream/promises';
import { createCsvStream } from '../../lib/csv.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import type { ExportRequest } from './exports.schemas.js';
import { prepareExport } from './exports.service.js';

export const exportTransactionsHandler = asyncHandler<never, ExportRequest>(async (req, res) => {
  const { filename, rowCount, rows } = await prepareExport(req.body);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Row-Count', String(rowCount));
  await pipeline(rows, createCsvStream(req.body.columns), res).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
      req.log.info({ rowCount }, 'csv download aborted by client');
    },
  );
});
