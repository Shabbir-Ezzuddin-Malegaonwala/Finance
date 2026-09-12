import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { UserModel } from '../src/modules/auth/user.model.js';
import { seed } from '../src/scripts/seed.js';
import { ANALYST_CREDENTIALS, bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';

const app = createApp();

useTestDb();

const DEFAULT_PREFERENCES = {
  pageSize: 10,
  dateFormat: 'EEE,d MMM yyyy',
  numberLocale: 'en-US',
  defaultGranularity: 'month',
  defaultExportPreset: 'finance-summary',
  emailDigest: 'off',
};

describe('users', () => {
  let accessToken: string;
  let refreshCookie: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken, refreshCookie } = await loginAsAnalyst(app));
  });

  it('GET /users/me returns preference defaults and createdAt', async () => {
    const response = await request(app).get('/api/users/me').set(bearer(accessToken));

    expect(response.status).toBe(200);
    expect(response.body.data.preferences).toEqual(DEFAULT_PREFERENCES);
    expect(new Date(response.body.data.createdAt as string).getTime()).not.toBeNaN();
  });

  it('returns preference defaults for a user document that predates preferences', async () => {
    await UserModel.updateOne({ userId: 'analyst' }, { $unset: { preferences: 1 } });
    const me = await request(app).get('/api/users/me').set(bearer(accessToken));
    const preferences = await request(app)
      .get('/api/users/me/preferences')
      .set(bearer(accessToken));

    expect(me.body.data.preferences).toEqual(DEFAULT_PREFERENCES);
    expect(preferences.body.data).toEqual(DEFAULT_PREFERENCES);
  });

  it('rejects a name shorter than 2 characters with VALIDATION_FAILED', async () => {
    const response = await request(app)
      .patch('/api/users/me')
      .set(bearer(accessToken))
      .send({ name: 'A' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('persists a name and avatarUrl patch', async () => {
    const response = await request(app)
      .patch('/api/users/me')
      .set(bearer(accessToken))
      .send({ name: 'New Name', avatarUrl: 'https://example.com/avatar.png' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: 'New Name',
      avatarUrl: 'https://example.com/avatar.png',
    });
  });

  it('rejects a non-https avatarUrl with VALIDATION_FAILED', async () => {
    const response = await request(app)
      .patch('/api/users/me')
      .set(bearer(accessToken))
      .send({ avatarUrl: 'http://example.com/avatar.png' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  describe('password change', () => {
    it('wrong current password -> PASSWORD_INCORRECT', async () => {
      const response = await request(app)
        .patch('/api/users/me/password')
        .set(bearer(accessToken))
        .send({ currentPassword: 'wrong-password', newPassword: 'NewPass@123' });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('PASSWORD_INCORRECT');
    });

    it('same value as current -> VALIDATION_FAILED', async () => {
      const response = await request(app)
        .patch('/api/users/me/password')
        .set(bearer(accessToken))
        .send({
          currentPassword: ANALYST_CREDENTIALS.password,
          newPassword: ANALYST_CREDENTIALS.password,
        });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    });

    it('succeeds with 204, old password fails, new password works, and other sessions are revoked', async () => {
      const otherLogin = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
      const otherCookie = otherLogin.get('Set-Cookie')?.[0]?.split(';')[0] ?? '';

      const change = await request(app)
        .patch('/api/users/me/password')
        .set(bearer(accessToken))
        .send({ currentPassword: ANALYST_CREDENTIALS.password, newPassword: 'NewPass@123' });
      expect(change.status).toBe(204);

      const oldLogin = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app)
        .post('/api/auth/login')
        .send({ ...ANALYST_CREDENTIALS, password: 'NewPass@123' });
      expect(newLogin.status).toBe(200);

      const otherRefresh = await request(app).post('/api/auth/refresh').set('Cookie', otherCookie);
      expect(otherRefresh.status).toBe(401);
      expect(otherRefresh.body.code).toBe('AUTH_REFRESH_INVALID');

      const ownRefresh = await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie);
      expect(ownRefresh.status).toBe(200);
    });
  });

  it('rate limits repeated wrong current-password attempts per user', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(app)
        .patch('/api/users/me/password')
        .set(bearer(accessToken))
        .send({ currentPassword: 'wrong-password', newPassword: 'Another@123' });
    }
    const limited = await request(app)
      .patch('/api/users/me/password')
      .set(bearer(accessToken))
      .send({ currentPassword: 'wrong-password', newPassword: 'Another@123' });
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
  });

  describe('preferences', () => {
    it('rejects an invalid enum value with VALIDATION_FAILED', async () => {
      const response = await request(app)
        .put('/api/users/me/preferences')
        .set(bearer(accessToken))
        .send({ ...DEFAULT_PREFERENCES, dateFormat: 'not-a-format' });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_FAILED');
    });

    it('persists valid preferences and reflects them in /auth/me', async () => {
      const updated = { ...DEFAULT_PREFERENCES, pageSize: 50, numberLocale: 'en-IN' as const };

      const put = await request(app)
        .put('/api/users/me/preferences')
        .set(bearer(accessToken))
        .send(updated);
      expect(put.status).toBe(200);
      expect(put.body.data).toEqual(updated);

      const me = await request(app).get('/api/auth/me').set(bearer(accessToken));
      expect(me.body.data.preferences).toEqual(updated);

      const get = await request(app).get('/api/users/me/preferences').set(bearer(accessToken));
      expect(get.body.data).toEqual(updated);
    });
  });
});
