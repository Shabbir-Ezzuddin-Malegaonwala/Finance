import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  createReportHandler,
  deleteReportHandler,
  downloadReportHandler,
  getReportHandler,
  listReportsHandler,
} from './reports.controller.js';
import {
  createReportSchema,
  reportIdParamsSchema,
  reportListQuerySchema,
} from './reports.schemas.js';

export const reportsRouter = Router();

reportsRouter.post('/', validate('body', createReportSchema), createReportHandler);
reportsRouter.get('/', validate('query', reportListQuerySchema), listReportsHandler);
reportsRouter.get('/:id', validate('params', reportIdParamsSchema), getReportHandler);
reportsRouter.get('/:id/download', validate('params', reportIdParamsSchema), downloadReportHandler);
reportsRouter.delete('/:id', validate('params', reportIdParamsSchema), deleteReportHandler);
