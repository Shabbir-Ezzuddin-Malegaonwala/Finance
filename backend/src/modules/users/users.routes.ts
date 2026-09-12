import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { rateLimited } from '../../lib/errors.js';
import { validate } from '../../middleware/validate.js';
import {
  changePasswordHandler,
  getPreferencesHandler,
  meHandler,
  putPreferencesHandler,
  updateMeHandler,
} from './users.controller.js';
import {
  changePasswordSchema,
  preferencesBodySchema,
  updateProfileSchema,
} from './users.schemas.js';

const passwordChangeRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `user:${req.user.id}`,
  handler: (_req, _res, next) => next(rateLimited()),
});

export const usersRouter = Router();

usersRouter.get('/me', meHandler);
usersRouter.patch('/me', validate('body', updateProfileSchema), updateMeHandler);
usersRouter.patch(
  '/me/password',
  passwordChangeRateLimiter,
  validate('body', changePasswordSchema),
  changePasswordHandler,
);
usersRouter.get('/me/preferences', getPreferencesHandler);
usersRouter.put('/me/preferences', validate('body', preferencesBodySchema), putPreferencesHandler);
