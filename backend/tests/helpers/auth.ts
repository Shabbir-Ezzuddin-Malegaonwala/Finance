import type { Express } from 'express';
import request from 'supertest';
import { authRateLimitStore } from '../../src/modules/auth/auth.routes.js';

export const ANALYST_CREDENTIALS = { email: 'analyst@loopr.finance', password: 'Analyst@123' };

export const loginAsAnalyst = async (app: Express) => {
  await authRateLimitStore.resetAll();
  const response = await request(app).post('/api/auth/login').send(ANALYST_CREDENTIALS);
  const setCookie = response.get('Set-Cookie')?.[0] ?? '';
  return {
    accessToken: response.body.data.accessToken as string,
    refreshCookie: setCookie.split(';')[0] ?? '',
  };
};

export const bearer = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });
