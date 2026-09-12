import { Router } from 'express';
import { pingDb } from './config/db.js';
import { authenticate } from './middleware/authenticate.js';
import { asyncHandler } from './middleware/errorHandler.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { exportsRouter } from './modules/exports/exports.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { usersRouter } from './modules/users/users.routes.js';

export const apiRouter = Router();

apiRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    if (!(await pingDb())) {
      res.status(503).json({ status: 'degraded', db: 'down' });
      return;
    }
    res.json({ status: 'ok', db: 'up', uptime: Math.round(process.uptime()) });
  }),
);
apiRouter.use('/auth', authRouter);
apiRouter.use(authenticate);
apiRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
apiRouter.use('/transactions', transactionsRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/exports', exportsRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/reports', reportsRouter);
