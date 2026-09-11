import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { useTestDb } from './helpers/db.js';

const app = createApp();

useTestDb();

describe('health', () => {
  it('reports ok with db up when Mongo is connected, without auth', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up', uptime: expect.any(Number) });
  });
});
