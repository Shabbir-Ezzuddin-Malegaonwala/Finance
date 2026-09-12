import { Router } from 'express';
import { MemoryStore, rateLimit, type Options } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { rateLimited } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import {
  listSessionsHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  revokeOtherSessionsHandler,
  revokeSessionHandler,
  registerHandler,
} from './auth.controller.js';
import { loginBodySchema, registerBodySchema, sessionIdParamsSchema } from './auth.schemas.js';

export const authRateLimitStores = {
  login: new MemoryStore(),
  loginByEmail: new MemoryStore(),
  refresh: new MemoryStore(),
};

const perMinute = (
  limit: number,
  store: MemoryStore,
  keyGenerator?: Options['keyGenerator'],
  skipSuccessfulRequests = false,
) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store,
    keyGenerator,
    skipSuccessfulRequests,
    handler: (_req, _res, next) => next(rateLimited()),
  });

const loginRateLimiter = perMinute(env.LOGIN_RATE_LIMIT_PER_MINUTE, authRateLimitStores.login);
const loginByEmailRateLimiter = perMinute(
  env.LOGIN_RATE_LIMIT_PER_MINUTE,
  authRateLimitStores.loginByEmail,
  (req) => {
    const email = (req.body as { email?: unknown } | undefined)?.email;
    return `email:${typeof email === 'string' ? email.trim().toLowerCase() : ''}`;
  },
  true,
);
const refreshRateLimiter = perMinute(
  env.REFRESH_RATE_LIMIT_PER_MINUTE,
  authRateLimitStores.refresh,
);

export const authRouter = Router();

authRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
authRouter.post(
  '/login',
  loginRateLimiter,
  loginByEmailRateLimiter,
  validate('body', loginBodySchema),
  loginHandler,
);
authRouter.post(
  '/register',
  loginRateLimiter,
  validate('body', registerBodySchema),
  registerHandler,
);
authRouter.post('/refresh', refreshRateLimiter, refreshHandler);
authRouter.post('/logout', logoutHandler);
authRouter.get('/me', authenticate, meHandler);
authRouter.get('/sessions', authenticate, listSessionsHandler);
authRouter.delete(
  '/sessions/:familyId',
  authenticate,
  validate('params', sessionIdParamsSchema),
  revokeSessionHandler,
);
authRouter.delete('/sessions', authenticate, revokeOtherSessionsHandler);
