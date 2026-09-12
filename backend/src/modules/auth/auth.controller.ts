import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import type { LoginBody } from './auth.schemas.js';
import {
  getCurrentUser,
  login,
  refreshSession,
  revokeSession,
  type AuthSession,
} from './auth.service.js';

const REFRESH_COOKIE = 'refreshToken';

const refreshCookieOptions = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  path: '/api/auth',
  secure: env.NODE_ENV === 'production' && req.secure,
});

const refreshCookie = (req: Request) =>
  (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];

const sendSession = (req: Request, res: Response, session: AuthSession) => {
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...refreshCookieOptions(req),
    expires: session.refreshExpiresAt,
  });
  res.json({
    data: { accessToken: session.accessToken, expiresIn: session.expiresIn, user: session.user },
  });
};

export const loginHandler = asyncHandler<never, LoginBody>(async (req, res) => {
  sendSession(req, res, await login(req.body.email, req.body.password));
});

export const refreshHandler = asyncHandler(async (req, res) => {
  sendSession(req, res, await refreshSession(refreshCookie(req)));
});

export const logoutHandler = asyncHandler(async (req, res) => {
  await revokeSession(refreshCookie(req));
  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions(req));
  res.status(204).end();
});

export const meHandler = asyncHandler(async (req, res) => {
  res.json({ data: await getCurrentUser(req.user.id) });
});
