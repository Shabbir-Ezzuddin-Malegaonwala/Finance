import type { RequestHandler } from 'express';
import { tokenMissing } from '../lib/errors.js';
import { verifyAccessToken } from '../modules/auth/auth.service.js';
import type { UserRole } from '../modules/auth/user.model.js';

export type AuthUser = { id: string; role: UserRole; familyId: string };

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface Request {
      user: AuthUser;
    }
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.header('authorization')?.split(' ') ?? [];
  if (scheme?.toLowerCase() !== 'bearer' || !token) return next(tokenMissing());
  const payload = verifyAccessToken(token);
  req.user = { id: payload.sub, role: payload.role, familyId: payload.familyId };
  next();
};
