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
