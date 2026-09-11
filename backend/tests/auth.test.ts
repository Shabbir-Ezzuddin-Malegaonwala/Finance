import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { authRateLimitStore } from '../src/modules/auth/auth.routes.js';
import { seed } from '../src/scripts/seed.js';
import { ANALYST_CREDENTIALS, bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';

const app = createApp();

useTestDb();

describe('auth', () => {
  beforeEach(async () => {
    await authRateLimitStore.resetAll();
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

  it('rotates the refresh cookie and revokes the whole family when an old cookie is reused', async () => {
    const { refreshCookie: firstCookie } = await loginAsAnalyst(app);

    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(rotated.status).toBe(200);
    expect(typeof rotated.body.data.accessToken).toBe('string');
    const secondCookie = rotated.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';
    expect(secondCookie).toMatch(/^refreshToken=/);
    expect(secondCookie).not.toBe(firstCookie);

    const reused = await request(app).post('/api/auth/refresh').set('Cookie', firstCookie);
    expect(reused.status).toBe(401);
    expect(reused.body.code).toBe('AUTH_REFRESH_INVALID');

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
});
