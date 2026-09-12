import { asyncHandler } from '../../middleware/errorHandler.js';
import type { NotificationIdParams, NotificationListQuery } from './notifications.schemas.js';
import { listNotifications, markAllRead, setReadState } from './notifications.service.js';

export const listNotificationsHandler = asyncHandler<NotificationListQuery>(async (req, res) => {
  res.json(await listNotifications(req.user.id, req.query));
});

export const markReadHandler = asyncHandler<never, never, NotificationIdParams>(
  async (req, res) => {
    res.json({ data: await setReadState(req.user.id, req.params.id, true) });
  },
);

export const markUnreadHandler = asyncHandler<never, never, NotificationIdParams>(
  async (req, res) => {
    res.json({ data: await setReadState(req.user.id, req.params.id, false) });
  },
);

export const markAllReadHandler = asyncHandler(async (req, res) => {
  res.json({ data: { updated: await markAllRead(req.user.id) } });
});
