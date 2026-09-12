import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  listNotificationsHandler,
  markAllReadHandler,
  markReadHandler,
  markUnreadHandler,
} from './notifications.controller.js';
import {
  notificationIdParamsSchema,
  notificationListQuerySchema,
} from './notifications.schemas.js';

export const notificationsRouter = Router();

notificationsRouter.get(
  '/',
  validate('query', notificationListQuerySchema),
  listNotificationsHandler,
);
notificationsRouter.patch(
  '/:id/read',
  validate('params', notificationIdParamsSchema),
  markReadHandler,
);
notificationsRouter.patch(
  '/:id/unread',
  validate('params', notificationIdParamsSchema),
  markUnreadHandler,
);
notificationsRouter.post('/read-all', markAllReadHandler);
