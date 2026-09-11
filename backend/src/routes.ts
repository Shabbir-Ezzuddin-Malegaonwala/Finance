import { Router } from 'express';
import { isDbConnected } from './config/db.js';
import { authenticate } from './middleware/authenticate.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { exportsRouter } from './modules/exports/exports.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  if (!isDbConnected()) return res.status(503).json({ status: 'degraded', db: 'down' });
  res.json({ status: 'ok', db: 'up', uptime: Math.round(process.uptime()) });
});
apiRouter.use('/auth', authRouter);
apiRouter.use(authenticate);
apiRouter.use('/transactions', transactionsRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/exports', exportsRouter);
