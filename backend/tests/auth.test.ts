import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { authRateLimitStores } from '../src/modules/auth/auth.routes.js';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model.js';
import { UserModel } from '../src/modules/auth/user.model.js';
import { seed } from '../src/scripts/seed.js';
import { ANALYST_CREDENTIALS, bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';

const app = createApp();

useTestDb();

type SessionRow = { familyId: string; current: boolean; userAgent: string };

const jtiFromCookie = (cookie: string) => {
  const token = cookie.split('=')[1] ?? '';
  return (jwt.decode(token) as { jti: string }).jti;
};

describe('auth', () => {
  beforeEach(async () => {
    await Promise.all(Object.values(authRateLimitStores).map((store) => store.resetAll()));
    await seed();
  });

  it('logs in with the seeded analyst and sets an httpOnly refresh cookie', async () => {
    const response = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      expiresIn: 900,
      user: { id: 'analyst', email: ANALYST_CREDENTIALS.email, role: 'analyst' },
    });
    expect(typeof response.body.data.accessToken).toBe('string');
    const cookie = response.get('Set-Cookie')?.[0] ?? '';
    expect(cookie).toMatch(/^refreshToken=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/auth');
  });

  it('rejects a wrong password with AUTH_INVALID_CREDENTIALS', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ ...ANALYST_CREDENTIALS, password: 'nope' });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('AUTH_INVALID_CREDENTIALS');
  });

  it('rejects a protected route without a token with AUTH_TOKEN_MISSING', async () => {
    const response = await request(app).get('/api/transactions');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('AUTH_TOKEN_MISSING');
  });

  it('rejects an expired access token with AUTH_TOKEN_EXPIRED', async () => {
    const expiredToken = jwt.sign({ sub: 'analyst', role: 'analyst' }, env.JWT_ACCESS_SECRET, {
      expiresIn: -10,
    });
    const response = await request(app).get('/api/transactions').set(bearer(expiredToken));

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('AUTH_TOKEN_EXPIRED');
  });

  it('rotates the refresh cookie and returns the current token when the old one is reused within the grace window', async () => {
    const { refreshCookie: firstCookie } = await loginAsAnalyst(app);

    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(rotated.status).toBe(200);
    expect(typeof rotated.body.data.accessToken).toBe('string');
    const secondCookie = rotated.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
    expect(secondCookie).toMatch(/^refreshToken=/);
    expect(secondCookie).not.toBe(firstCookie);

    const reusedWithinGrace = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie);
    expect(reusedWithinGrace.status).toBe(200);
    expect(typeof reusedWithinGrace.body.data.accessToken).toBe('string');
    const graceCookie = reusedWithinGrace.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
    expect(jtiFromCookie(graceCookie)).toBe(jtiFromCookie(secondCookie));
  });

  it('revokes the whole family when the old cookie is reused after the grace window expires', async () => {
    const { refreshCookie: firstCookie } = await loginAsAnalyst(app);

    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    const secondCookie = rotated.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

    await RefreshTokenModel.updateOne(
      { jti: jtiFromCookie(firstCookie) },
      { rotatedAt: new Date(Date.now() - 11_000) },
    );

    const reusedAfterGrace = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie);
    expect(reusedAfterGrace.status).toBe(401);
    expect(reusedAfterGrace.body.code).toBe('AUTH_REFRESH_INVALID');

    const afterFamilyRevoked = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', secondCookie);
    expect(afterFamilyRevoked.status).toBe(401);
    expect(afterFamilyRevoked.body.code).toBe('AUTH_REFRESH_INVALID');
  });

  it('logs out with 204 and the refresh cookie can no longer be used', async () => {
    const { refreshCookie } = await loginAsAnalyst(app);

    const logout = await request(app).post('/api/auth/logout').set('Cookie', refreshCookie);
    expect(logout.status).toBe(204);
    expect(logout.text).toBe('');

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshAfterLogout.status).toBe(401);
    expect(refreshAfterLogout.body.code).toBe('AUTH_REFRESH_INVALID');
  });

  it('returns the current user on GET /auth/me', async () => {
    const { accessToken } = await loginAsAnalyst(app);
    const response = await request(app).get('/api/auth/me').set(bearer(accessToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      id: 'analyst',
      email: ANALYST_CREDENTIALS.email,
      name: 'Loopr Analyst',
      avatarUrl: expect.any(String),
      role: 'analyst',
      preferences: {
        pageSize: 10,
        dateFormat: 'EEE,d MMM yyyy',
        numberLocale: 'en-US',
        defaultGranularity: 'month',
        defaultExportPreset: 'finance-summary',
      },
      createdAt: expect.any(String),
    });
  });

  it('rate limits the 11th auth request within a minute with RATE_LIMITED', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const allowed = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
      expect(allowed.status).toBe(200);
    }
    const limited = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);

    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({ code: 'RATE_LIMITED', requestId: expect.any(String) });
  });

  it('does not count refresh calls against the login limit', async () => {
    const { refreshCookie } = await loginAsAnalyst(app);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie);
      expect(refreshed.status).toBe(200);
    }
    const login = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
    expect(login.status).toBe(200);
  });

  it('re-seeding keeps an existing analyst password instead of resetting it', async () => {
    const changedHash = 'changed-by-the-user';
    await UserModel.updateOne({ userId: 'analyst' }, { passwordHash: changedHash });
    await seed();
    const analyst = await UserModel.findOne({ userId: 'analyst' }).lean();
    expect(analyst?.passwordHash).toBe(changedHash);
  });

  it('locks an email after 10 failed attempts even when the IP budget is fresh', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await authRateLimitStores.login.resetAll();
      await request(app)
        .post('/api/auth/login')
        .send({ email: '  someone@loopr.finance ', password: 'x'.repeat(8) });
    }
    await authRateLimitStores.login.resetAll();
    const limited = await request(app)
      .post('/api/auth/login')
      .send({ email: 'SOMEONE@loopr.finance', password: 'x'.repeat(8) });
    expect(limited.status).toBe(429);
  });

  it('does not count successful logins against the per-email budget', async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await authRateLimitStores.login.resetAll();
      const ok = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
      expect(ok.status).toBe(200);
    }
  });
});

describe('sessions', () => {
  beforeEach(async () => {
    await Promise.all(Object.values(authRateLimitStores).map((store) => store.resetAll()));
    await seed();
  });

  it('lists a session per login with exactly one current and the captured user agent', async () => {
    const first = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'device-one')
      .send(ANALYST_CREDENTIALS);
    const second = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'device-two')
      .send(ANALYST_CREDENTIALS);
    const accessToken = second.body.data.accessToken as string;
    const currentCookie = second.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

    const response = await request(app)
      .get('/api/auth/sessions')
      .set(bearer(accessToken))
      .set('Cookie', currentCookie);

    const sessions = response.body.data as SessionRow[];
    expect(response.status).toBe(200);
    expect(sessions).toHaveLength(2);
    expect(sessions.filter((session) => session.current)).toHaveLength(1);
    expect(sessions.map((session) => session.userAgent).sort()).toEqual([
      'device-one',
      'device-two',
    ]);
    expect(first.status).toBe(200);
  });

  it('revokes another session so its cookie can no longer refresh, and rejects an unknown familyId', async () => {
    const { accessToken, refreshCookie: ownCookie } = await loginAsAnalyst(app);
    const other = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
    const otherCookie = other.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

    const sessionsResponse = await request(app)
      .get('/api/auth/sessions')
      .set(bearer(accessToken))
      .set('Cookie', ownCookie);
    const sessions = sessionsResponse.body.data as SessionRow[];
    const otherFamilyId = sessions.find((session) => !session.current)?.familyId ?? '';

    const revoke = await request(app)
      .delete(`/api/auth/sessions/${otherFamilyId}`)
      .set(bearer(accessToken));
    expect(revoke.status).toBe(204);

    const refreshOther = await request(app).post('/api/auth/refresh').set('Cookie', otherCookie);
    expect(refreshOther.status).toBe(401);
    expect(refreshOther.body.code).toBe('AUTH_REFRESH_INVALID');

    const unknown = await request(app)
      .delete('/api/auth/sessions/00000000-0000-0000-0000-000000000000')
      .set(bearer(accessToken));
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('SESSION_NOT_FOUND');
  });

  it('signs out everywhere else, leaving only the current session alive', async () => {
    const { accessToken, refreshCookie: ownCookie } = await loginAsAnalyst(app);
    const other = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
    const otherCookie = other.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

    const revokeOthers = await request(app)
      .delete('/api/auth/sessions')
      .set(bearer(accessToken))
      .set('Cookie', ownCookie);
    expect(revokeOthers.status).toBe(204);

    const refreshOther = await request(app).post('/api/auth/refresh').set('Cookie', otherCookie);
    expect(refreshOther.status).toBe(401);

    const refreshOwn = await request(app).post('/api/auth/refresh').set('Cookie', ownCookie);
    expect(refreshOwn.status).toBe(200);
  });

  it('a revoked session access token stops working immediately', async () => {
    const first = await loginAsAnalyst(app);
    const second = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
    const secondToken = second.body.data.accessToken as string;
    const sessions = await request(app).get('/api/auth/sessions').set(bearer(first.accessToken));
    const other = (sessions.body.data as { familyId: string; current: boolean }[]).find(
      (session) => !session.current,
    );

    await request(app)
      .delete(`/api/auth/sessions/${other?.familyId}`)
      .set(bearer(first.accessToken));

    const afterRevoke = await request(app)
      .get('/api/transactions?limit=1')
      .set(bearer(secondToken));
    expect(afterRevoke.status).toBe(401);
    expect(afterRevoke.body.code).toBe('AUTH_TOKEN_INVALID');
    const stillWorks = await request(app)
      .get('/api/transactions?limit=1')
      .set(bearer(first.accessToken));
    expect(stillWorks.status).toBe(200);
  });

  it('logout invalidates the access token immediately', async () => {
    const { accessToken, refreshCookie } = await loginAsAnalyst(app);
    await request(app).post('/api/auth/logout').set('Cookie', refreshCookie);
    const afterLogout = await request(app).get('/api/auth/me').set(bearer(accessToken));
    expect(afterLogout.status).toBe(401);
  });

  describe('register', () => {
    const newUser = { name: 'Nadia Rahman', email: 'nadia@loopr.finance', password: 'Nadia@12345' };

    it('creates an account, signs the user in and returns the profile with default preferences', async () => {
      const response = await request(app).post('/api/auth/register').send(newUser);
      expect(response.status).toBe(201);
      expect(response.body.data.user).toMatchObject({
        name: newUser.name,
        email: newUser.email,
        role: 'analyst',
      });
      expect(response.body.data.user.preferences.pageSize).toBe(10);
      expect(response.get('Set-Cookie')?.[0]).toMatch(/refreshToken=/);
      const list = await request(app)
        .get('/api/transactions?limit=1')
        .set(bearer(response.body.data.accessToken as string));
      expect(list.status).toBe(200);
    });

    it('rejects a duplicate email with EMAIL_ALREADY_EXISTS', async () => {
      await request(app).post('/api/auth/register').send(newUser);
      const duplicate = await request(app)
        .post('/api/auth/register')
        .send({ ...newUser, email: 'NADIA@loopr.finance' });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('validates name, email and password', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ name: 'N', email: 'not-an-email', password: 'short' });
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    });

    it('lets the new user log in afterwards', async () => {
      await request(app).post('/api/auth/register').send(newUser);
      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: newUser.email, password: newUser.password });
      expect(login.status).toBe(200);
    });
  });
});
