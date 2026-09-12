import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import type { LoginBody, RegisterBody } from './auth.schemas.js';
import type { SessionIdParams } from './auth.schemas.js';
import {
  getCurrentUser,
  listSessions,
  login,
  refreshSession,
  revokeFamilyForUser,
  revokeOtherFamilies,
  revokeSession,
  type AuthSession,
  register,
} from './auth.service.js';

const REFRESH_COOKIE = 'refreshToken';

const refreshCookieOptions = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  path: '/api/auth',
  secure: env.NODE_ENV === 'production' && req.secure,
});

export const refreshCookie = (req: Request) =>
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

const loginMeta = (req: Request) => ({
  userAgent: req.get('user-agent') ?? null,
  ip: req.ip ?? null,
});

export const loginHandler = asyncHandler<never, LoginBody>(async (req, res) => {
  sendSession(req, res, await login(req.body.email, req.body.password, loginMeta(req)));
});

export const registerHandler = asyncHandler<never, RegisterBody>(async (req, res) => {
  const session = await register(req.body, loginMeta(req));
  res.status(201);
  sendSession(req, res, session);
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

export const listSessionsHandler = asyncHandler(async (req, res) => {
  res.json({ data: await listSessions(req.user.id, req.user.familyId) });
});

export const revokeSessionHandler = asyncHandler<never, never, SessionIdParams>(
  async (req, res) => {
    await revokeFamilyForUser(req.user.id, req.params.familyId);
    if (req.user.familyId === req.params.familyId) {
      res.clearCookie(REFRESH_COOKIE, refreshCookieOptions(req));
    }
    res.status(204).end();
  },
);

export const revokeOtherSessionsHandler = asyncHandler(async (req, res) => {
  const currentFamilyId = req.user.familyId;
  await revokeOtherFamilies(req.user.id, currentFamilyId);
  res.status(204).end();
});
