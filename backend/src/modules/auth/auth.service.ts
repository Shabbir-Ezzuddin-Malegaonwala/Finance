import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import {
  invalidCredentials,
  refreshInvalid,
  sessionNotFound,
  tokenExpired,
  tokenInvalid,
  emailAlreadyExists,
} from '../../lib/errors.js';
import { RefreshTokenModel, type RefreshTokenRecord } from './refreshToken.model.js';
import {
  UserModel,
  type Preferences,
  type UserRecord,
  type UserRole,
  DEFAULT_PREFERENCES,
} from './user.model.js';

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  role: UserRole;
  preferences: Preferences;
  createdAt: Date;
};

export type LoginMeta = { userAgent: string | null; ip: string | null };

export type Session = {
  familyId: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
  current: boolean;
};

type AccessTokenPayload = { sub: string; role: UserRole; familyId: string };

type RefreshTokenPayload = { sub: string; jti: string; familyId: string };

export type AuthSession = {
  jti: string;
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
  refreshToken: string;
  refreshExpiresAt: Date;
};

const DAY_SECONDS = 86_400;
const REFRESH_REUSE_GRACE_MS = 10_000;
const BCRYPT_COST = 12;
const UNKNOWN_USER_HASH = bcrypt.hashSync('unknown-user-timing-pad', 12);

export const toPublicUser = (user: UserRecord): PublicUser => ({
  id: user.userId,
  email: user.email,
  name: user.name,
  avatarUrl: user.avatarUrl,
  role: user.role,
  preferences: { ...DEFAULT_PREFERENCES, ...user.preferences },
  createdAt: user.createdAt,
});

const signSession = (
  user: UserRecord,
  familyId: string,
  jti: string,
  refreshExpiresAt: Date,
): AuthSession => {
  const accessPayload: AccessTokenPayload = { sub: user.userId, role: user.role, familyId };
  const refreshPayload: RefreshTokenPayload = { sub: user.userId, jti, familyId };
  const refreshTtlSeconds = Math.max(
    1,
    Math.floor((refreshExpiresAt.getTime() - Date.now()) / 1000),
  );
  return {
    jti,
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

const issueSession = async (
  user: UserRecord,
  familyId: string,
  jti: string = randomUUID(),
  meta?: LoginMeta,
): Promise<AuthSession> => {
  const refreshExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_SECONDS * 1000);
  await RefreshTokenModel.create({
    jti,
    familyId,
    userId: user.userId,
    revoked: false,
    expiresAt: refreshExpiresAt,
    userAgent: meta?.userAgent ?? null,
    ip: meta?.ip ?? null,
  });
  return signSession(user, familyId, jti, refreshExpiresAt);
};

const reuseWithinGrace = async (payload: RefreshTokenPayload): Promise<AuthSession | null> => {
  const consumedToken = await RefreshTokenModel.findOne({ jti: payload.jti }).lean();
  const rotatedAt = consumedToken?.rotatedAt;
  if (!consumedToken || !rotatedAt || !consumedToken.replacedByJti) return null;
  if (Date.now() - rotatedAt.getTime() > REFRESH_REUSE_GRACE_MS) return null;

  const currentToken = await RefreshTokenModel.findOne({
    jti: consumedToken.replacedByJti,
    revoked: false,
  }).lean();
  if (!currentToken) return null;

  const user = await UserModel.findOne({ userId: currentToken.userId }).lean();
  if (!user) return null;

  return signSession(user, currentToken.familyId, currentToken.jti, currentToken.expiresAt);
};

export const parseRefreshToken = (token: string | undefined): RefreshTokenPayload | null => {
  if (!token) return null;
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    }) as RefreshTokenPayload;
  } catch {
    return null;
  }
};

const revokeFamily = (familyId: string) =>
  RefreshTokenModel.updateMany({ familyId }, { revoked: true });

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as Partial<AccessTokenPayload>;
    if (!payload.sub || !payload.role || !payload.familyId) throw tokenInvalid();
    return payload as AccessTokenPayload;
  } catch (error) {
    throw error instanceof jwt.TokenExpiredError ? tokenExpired() : tokenInvalid();
  }
};

export const login = async (
  email: string,
  password: string,
  meta: LoginMeta,
): Promise<AuthSession> => {
  const user = await UserModel.findOne({ email }).lean();
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
  if (!user?.passwordHash || !passwordMatches) throw invalidCredentials();
  return issueSession(user, randomUUID(), undefined, meta);
};

export const register = async (
  input: { name: string; email: string; password: string },
  meta: LoginMeta,
): Promise<AuthSession> => {
  if (await UserModel.exists({ email: input.email })) throw emailAlreadyExists();
  const userId = `user_${randomUUID().slice(0, 8)}`;
  const created = await UserModel.create({
    userId,
    name: input.name,
    email: input.email,
    passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
    avatarUrl: `https://i.pravatar.cc/96?u=${encodeURIComponent(input.email)}`,
    role: 'analyst',
  }).catch((error: { code?: number }) => {
    if (error.code === 11000) throw emailAlreadyExists();
    throw error;
  });
  return issueSession(created.toObject(), randomUUID(), undefined, meta);
};

export const refreshSession = async (refreshToken: string | undefined): Promise<AuthSession> => {
  const payload = parseRefreshToken(refreshToken);
  if (!payload) throw refreshInvalid();

  const activeToken = await RefreshTokenModel.findOne({ jti: payload.jti, revoked: false }).lean();
  if (activeToken) {
    const user = await UserModel.findOne({ userId: activeToken.userId }).lean();
    if (!user) throw refreshInvalid();
    const session = await issueSession(user, activeToken.familyId);
    const rotatedToken = await RefreshTokenModel.findOneAndUpdate(
      { jti: payload.jti, revoked: false },
      { revoked: true, rotatedAt: new Date(), replacedByJti: session.jti },
    ).lean();
    if (rotatedToken) return session;
    await RefreshTokenModel.deleteOne({ jti: session.jti });
  }

  const graceSession = await reuseWithinGrace(payload);
  if (graceSession) return graceSession;

  await revokeFamily(payload.familyId);
  throw refreshInvalid();
};

export const revokeSession = async (refreshToken: string | undefined) => {
  const payload = parseRefreshToken(refreshToken);
  if (!payload) return;
  await revokeFamily(payload.familyId);
};

export const getCurrentUser = async (userId: string): Promise<PublicUser> => {
  const user = await UserModel.findOne({ userId }).lean();
  if (!user) throw tokenInvalid();
  return toPublicUser(user);
};

const familyLastUsedAt = (tokens: RefreshTokenRecord[], firstCreatedAt: Date) =>
  tokens.reduce((latest, token) => {
    const at = token.rotatedAt ?? token.createdAt;
    return at > latest ? at : latest;
  }, firstCreatedAt);

export const listSessions = async (
  userId: string,
  currentFamilyId: string | undefined,
): Promise<Session[]> => {
  const activeTokens = await RefreshTokenModel.find({
    userId,
    revoked: false,
    expiresAt: { $gt: new Date() },
  }).lean();
  const familyIds = activeTokens.map((token) => token.familyId);
  const familyTokens = await RefreshTokenModel.find({ userId, familyId: { $in: familyIds } })
    .sort({ createdAt: 1 })
    .lean();
  const tokensByFamily = new Map<string, RefreshTokenRecord[]>();
  for (const token of familyTokens) {
    const list = tokensByFamily.get(token.familyId) ?? [];
    list.push(token);
    tokensByFamily.set(token.familyId, list);
  }
  return activeTokens
    .map((active) => {
      const family = tokensByFamily.get(active.familyId) ?? [active];
      const first = family[0]!;
      return {
        familyId: active.familyId,
        createdAt: first.createdAt,
        lastUsedAt: familyLastUsedAt(family, first.createdAt),
        expiresAt: active.expiresAt,
        userAgent: first.userAgent ?? null,
        ip: first.ip ?? null,
        current: active.familyId === currentFamilyId,
      };
    })
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
};

export const revokeFamilyForUser = async (userId: string, familyId: string) => {
  const result = await RefreshTokenModel.updateMany(
    { userId, familyId, revoked: false },
    { revoked: true },
  );
  if (result.matchedCount === 0) throw sessionNotFound();
};

export const isFamilyActive = (familyId: string) =>
  RefreshTokenModel.exists({ familyId, revoked: false }).then(Boolean);

export const revokeOtherFamilies = (userId: string, currentFamilyId: string) =>
  RefreshTokenModel.updateMany(
    { userId, familyId: { $ne: currentFamilyId }, revoked: false },
    { revoked: true },
  );
