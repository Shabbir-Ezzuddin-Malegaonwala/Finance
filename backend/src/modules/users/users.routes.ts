import { Router } from 'express';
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

export const usersRouter = Router();

usersRouter.get('/me', meHandler);
usersRouter.patch('/me', validate('body', updateProfileSchema), updateMeHandler);
usersRouter.patch('/me/password', validate('body', changePasswordSchema), changePasswordHandler);
usersRouter.get('/me/preferences', getPreferencesHandler);
usersRouter.put('/me/preferences', validate('body', preferencesBodySchema), putPreferencesHandler);
