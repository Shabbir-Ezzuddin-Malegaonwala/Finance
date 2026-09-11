import { Router } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';
import { rateLimited } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { loginHandler, logoutHandler, meHandler, refreshHandler } from './auth.controller.js';
import { loginBodySchema } from './auth.schemas.js';

export const authRateLimitStore = new MemoryStore();

const authRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: authRateLimitStore,
  handler: (_req, _res, next) => next(rateLimited()),
});

export const authRouter = Router();

authRouter.use(authRateLimiter, (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
authRouter.post('/login', validate('body', loginBodySchema), loginHandler);
authRouter.post('/refresh', refreshHandler);
authRouter.post('/logout', logoutHandler);
authRouter.get('/me', authenticate, meHandler);
