import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { deriveNotifications } from '../src/modules/notifications/notifications.service.js';
import { seed } from '../src/scripts/seed.js';
import { bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';
import { fixtureRows } from './helpers/fixture.js';

const app = createApp();

useTestDb();

const toTransactionRecord = (row: (typeof fixtureRows)[number]) => ({
  ...row,
  userProfile: 'https://example.com/a.png',
});

describe('deriveNotifications', () => {
  it('derives one pending digest per month with pending rows, large items at 2x the average, and 12 monthly summaries', () => {
    const userNames = new Map(fixtureRows.map((row) => [row.userId, row.userId]));
    const notifications = deriveNotifications(fixtureRows.map(toTransactionRecord), userNames);
    const pending = notifications.filter((notification) => notification.type === 'pending');
    const large = notifications.filter((notification) => notification.type === 'large');
    const summary = notifications.filter((notification) => notification.type === 'summary');
    const average = fixtureRows.reduce((sum, row) => sum + row.amount, 0) / fixtureRows.length;
    const monthsWithPending = new Set(
      fixtureRows
        .filter((row) => row.status === 'Pending')
        .map((row) => row.date.toISOString().slice(0, 7)),
    );

    expect(pending).toHaveLength(monthsWithPending.size);
    expect(large).toHaveLength(fixtureRows.filter((row) => row.amount >= average * 2).length);
    expect(summary).toHaveLength(12);
    expect(pending[0]?.title).toMatch(/pending transaction/);
  });
});

describe('notifications', () => {
  let accessToken: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken } = await loginAsAnalyst(app));
  });

  it('lists newest first with unreadCount equal to the total initially', async () => {
    const response = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 50 });

    expect(response.status).toBe(200);
    expect(response.body.meta.unreadCount).toBe(response.body.meta.total);
    const rows = response.body.data as { createdAt: string }[];
    const createdTimes = rows.map((row) => new Date(row.createdAt).getTime());
    expect(createdTimes).toEqual([...createdTimes].sort((left, right) => right - left));
  });

  it('marks a notification read (idempotent) and decrements unreadCount, then reverts on unread', async () => {
    const list = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    const id = list.body.data[0].id as string;
    const unreadCount = list.body.meta.unreadCount as number;

    const read = await request(app).patch(`/api/notifications/${id}/read`).set(bearer(accessToken));
    expect(read.status).toBe(200);
    expect(read.body.data.read).toBe(true);

    const afterRead = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    expect(afterRead.body.meta.unreadCount).toBe(unreadCount - 1);

    const readAgain = await request(app)
      .patch(`/api/notifications/${id}/read`)
      .set(bearer(accessToken));
    expect(readAgain.status).toBe(200);
    const afterReadAgain = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    expect(afterReadAgain.body.meta.unreadCount).toBe(unreadCount - 1);

    const unread = await request(app)
      .patch(`/api/notifications/${id}/unread`)
      .set(bearer(accessToken));
    expect(unread.status).toBe(200);
    expect(unread.body.data.read).toBe(false);
    const afterUnread = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    expect(afterUnread.body.meta.unreadCount).toBe(unreadCount);
  });

  it('read-all marks every notification read', async () => {
    const readAll = await request(app).post('/api/notifications/read-all').set(bearer(accessToken));
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.updated).toBeGreaterThan(0);

    const response = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    expect(response.body.meta.unreadCount).toBe(0);
  });

  it('returns NOTIFICATION_NOT_FOUND for an unknown id', async () => {
    const response = await request(app)
      .patch('/api/notifications/000000000000000000000000/read')
      .set(bearer(accessToken));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOTIFICATION_NOT_FOUND');
  });

  it('filters by type', async () => {
    const response = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ type: 'summary', limit: 50 });

    const rows = response.body.data as { type: string }[];
    expect(response.status).toBe(200);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.type === 'summary')).toBe(true);
  });

  it('re-seeding keeps read state', async () => {
    const list = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    const id = list.body.data[0].id as string;
    await request(app).patch(`/api/notifications/${id}/read`).set(bearer(accessToken));

    await seed();

    const afterReseed = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ limit: 1 });
    expect(afterReseed.body.data[0].id).toBe(id);
    expect(afterReseed.body.data[0].read).toBe(true);
  });
});
