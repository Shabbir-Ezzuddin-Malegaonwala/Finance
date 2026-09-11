import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import {
  invalidCredentials,
  refreshInvalid,
  tokenExpired,
  tokenInvalid,
} from '../../lib/errors.js';
import { RefreshTokenModel } from './refreshToken.model.js';
import { UserModel, type UserRecord, type UserRole } from './user.model.js';

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  role: UserRole;
};

type AccessTokenPayload = { sub: string; role: UserRole };

type RefreshTokenPayload = { sub: string; jti: string; familyId: string };

export type AuthSession = {
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
  refreshToken: string;
  refreshExpiresAt: Date;
};

const DAY_SECONDS = 86_400;

const toPublicUser = (user: UserRecord): PublicUser => ({
  id: user.userId,
  email: user.email,
  name: user.name,
  avatarUrl: user.avatarUrl,
  role: user.role,
});

const issueSession = async (user: UserRecord, familyId: string): Promise<AuthSession> => {
  const jti = randomUUID();
  const refreshTtlSeconds = env.REFRESH_TOKEN_TTL_DAYS * DAY_SECONDS;
  const refreshExpiresAt = new Date(Date.now() + refreshTtlSeconds * 1000);
  await RefreshTokenModel.create({
    jti,
    familyId,
    userId: user.userId,
    revoked: false,
    expiresAt: refreshExpiresAt,
  });
  const accessPayload: AccessTokenPayload = { sub: user.userId, role: user.role };
  const refreshPayload: RefreshTokenPayload = { sub: user.userId, jti, familyId };
  return {
    accessToken: jwt.sign(accessPayload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.ACCESS_TOKEN_TTL,
    }),
    expiresIn: env.ACCESS_TOKEN_TTL,
    user: toPublicUser(user),
    refreshToken: jwt.sign(refreshPayload, env.JWT_REFRESH_SECRET, {
      expiresIn: refreshTtlSeconds,
    }),
    refreshExpiresAt,
  };
};

const parseRefreshToken = (token: string): RefreshTokenPayload | null => {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  } catch {
    return null;
  }
};

const revokeFamily = (familyId: string) =>
  RefreshTokenModel.updateMany({ familyId }, { revoked: true });

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  } catch (error) {
    throw error instanceof jwt.TokenExpiredError ? tokenExpired() : tokenInvalid();
  }
};

export const login = async (email: string, password: string): Promise<AuthSession> => {
  const user = await UserModel.findOne({ email }).lean();
  if (!user?.passwordHash) throw invalidCredentials();
  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) throw invalidCredentials();
  return issueSession(user, randomUUID());
};

export const refreshSession = async (refreshToken: string | undefined): Promise<AuthSession> => {
  const payload = refreshToken ? parseRefreshToken(refreshToken) : null;
  if (!payload) throw refreshInvalid();
  const rotatedToken = await RefreshTokenModel.findOneAndUpdate(
    { jti: payload.jti, revoked: false },
    { revoked: true },
  ).lean();
  if (!rotatedToken) {
    await revokeFamily(payload.familyId);
    throw refreshInvalid();
  }
  const user = await UserModel.findOne({ userId: rotatedToken.userId }).lean();
  if (!user) throw refreshInvalid();
  return issueSession(user, rotatedToken.familyId);
};

export const revokeSession = async (refreshToken: string | undefined) => {
  const payload = refreshToken ? parseRefreshToken(refreshToken) : null;
  if (!payload) return;
  await revokeFamily(payload.familyId);
};

export const getCurrentUser = async (userId: string): Promise<PublicUser> => {
  const user = await UserModel.findOne({ userId }).lean();
  if (!user) throw tokenInvalid();
  return toPublicUser(user);
};
