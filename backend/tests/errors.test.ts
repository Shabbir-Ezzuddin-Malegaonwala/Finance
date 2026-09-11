import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { useTestDb } from './helpers/db.js';

const app = createApp();

useTestDb();

describe('error envelope', () => {
  it('returns code, message and requestId on every error response', async () => {
    const unauthenticated = await request(app).get('/api/transactions');
    const unknownRoute = await request(app).get('/nowhere');
    const malformedJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(unauthenticated.body).toEqual({
      code: 'AUTH_TOKEN_MISSING',
      message: expect.any(String),
      requestId: expect.stringMatching(/^req_/),
    });
    expect(unknownRoute.status).toBe(404);
    expect(unknownRoute.body).toMatchObject({
      code: 'ROUTE_NOT_FOUND',
      message: expect.any(String),
      requestId: expect.any(String),
    });
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      requestId: expect.any(String),
    });
  });

  it('echoes a client-supplied X-Request-Id in the response header and body', async () => {
    const response = await request(app)
      .get('/api/transactions')
      .set('X-Request-Id', 'trace-abc-123');

    expect(response.headers['x-request-id']).toBe('trace-abc-123');
    expect(response.body.requestId).toBe('trace-abc-123');
  });
});
