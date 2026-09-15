import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import bcrypt from 'bcryptjs';
import { UserModel } from '../src/modules/auth/user.model.js';
import { ReportModel } from '../src/modules/reports/report.model.js';
import { seed } from '../src/scripts/seed.js';
import { bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';
import { fixtureRows } from './helpers/fixture.js';

const app = createApp();

useTestDb();

const BOM = Buffer.from([0xef, 0xbb, 0xbf]);

const download = (accessToken: string, id: string) =>
  request(app)
    .get(`/api/reports/${id}/download`)
    .set(bearer(accessToken))
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => callback(null, Buffer.concat(chunks)));
    });

describe('reports', () => {
  let accessToken: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken } = await loginAsAnalyst(app));
  });

  it('creates a ready report with rowCount matching the filtered total', async () => {
    const filters = { category: 'Expense', status: 'Pending' };
    const expected = fixtureRows.filter(
      (row) => row.category === 'Expense' && row.status === 'Pending',
    );

    const response = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id', 'amount'], filters });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('ready');
    expect(response.body.data.rowCount).toBe(expected.length);
  });

  it('download bytes start with BOM, CRLF, and header labels in the requested order; filters respected', async () => {
    const created = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['userName', 'amount', 'id'], filters: { userId: 'user_002' } });
    const id = created.body.data.id as string;
    const expected = fixtureRows.filter((row) => row.userId === 'user_002');

    const response = await download(accessToken, id);
    const body = response.body as Buffer;

    expect(body.subarray(0, 3).equals(BOM)).toBe(true);
    expect(body.toString('utf8')).toContain('\r\n');
    expect(body.subarray(BOM.length).toString('utf8').split('\r\n')[0]).toBe('User Name,Amount,ID');
    expect(response.headers['x-row-count']).toBe(String(expected.length));
  });

  it('lists newest first, scoped to the caller', async () => {
    await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'] });
    await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['amount'] });

    const response = await request(app).get('/api/reports').set(bearer(accessToken));

    const rows = response.body.data as { createdAt: string }[];
    expect(response.status).toBe(200);
    expect(rows).toHaveLength(2);
    const createdTimes = rows.map((row) => new Date(row.createdAt).getTime());
    expect(createdTimes).toEqual([...createdTimes].sort((left, right) => right - left));
  });

  it('GET an unknown report returns REPORT_NOT_FOUND', async () => {
    const response = await request(app)
      .get('/api/reports/000000000000000000000000')
      .set(bearer(accessToken));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('REPORT_NOT_FOUND');
  });

  it('downloading a generating/failed report returns REPORT_NOT_READY', async () => {
    const generating = await ReportModel.create({
      userId: 'analyst',
      filename: 'still-generating.csv',
      status: 'generating',
      columns: ['id'],
      filters: {},
      rowCount: null,
      sizeBytes: null,
      csv: null,
      error: null,
      completedAt: null,
    });

    const response = await download(accessToken, String(generating._id));

    expect(response.status).toBe(409);
    expect(JSON.parse((response.body as Buffer).toString('utf8')).code).toBe('REPORT_NOT_READY');
  });

  it('deletes a report so a later GET returns REPORT_NOT_FOUND', async () => {
    const created = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'] });
    const id = created.body.data.id as string;

    const deleted = await request(app).delete(`/api/reports/${id}`).set(bearer(accessToken));
    expect(deleted.status).toBe(204);

    const getAfterDelete = await request(app).get(`/api/reports/${id}`).set(bearer(accessToken));
    expect(getAfterDelete.status).toBe(404);
    expect(getAfterDelete.body.code).toBe('REPORT_NOT_FOUND');
  });

  it('creates a report notification once generation succeeds', async () => {
    const created = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'], filename: 'notif-check' });

    const notifications = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ type: 'report', limit: 50 });
    const rows = notifications.body.data as { reportId: string }[];

    expect(rows.some((row) => row.reportId === created.body.data.id)).toBe(true);
  });

  it('deleting a report also removes its notification', async () => {
    const created = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'], filename: 'cascade' });
    const id = created.body.data.id as string;
    await request(app).delete(`/api/reports/${id}`).set(bearer(accessToken));

    const notifications = await request(app)
      .get('/api/notifications')
      .set(bearer(accessToken))
      .query({ type: 'report', limit: 50 });
    const rows = notifications.body.data as { reportId: string }[];
    expect(rows.some((row) => row.reportId === id)).toBe(false);
  });

  it('never returns the stored csv in list or detail responses', async () => {
    await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'] });
    const list = await request(app).get('/api/reports').set(bearer(accessToken));
    const first = list.body.data[0] as Record<string, unknown>;
    expect(first).not.toHaveProperty('csv');
    const detail = await request(app)
      .get(`/api/reports/${first.id as string}`)
      .set(bearer(accessToken));
    expect(detail.body.data).not.toHaveProperty('csv');
  });

  it('another user cannot see, download or delete my report and does not get my notification', async () => {
    await UserModel.updateOne(
      { userId: 'user_002' },
      { passwordHash: await bcrypt.hash('Member@123', 4) },
    );
    const created = await request(app)
      .post('/api/reports')
      .set(bearer(accessToken))
      .send({ columns: ['id'], filename: 'mine' });
    const id = created.body.data.id as string;
    const other = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user002@loopr.finance', password: 'Member@123' });
    const otherToken = other.body.data.accessToken as string;

    const list = await request(app).get('/api/reports').set(bearer(otherToken));
    expect((list.body.data as { id: string }[]).some((row) => row.id === id)).toBe(false);
    expect((await request(app).get(`/api/reports/${id}`).set(bearer(otherToken))).status).toBe(404);
    expect(
      (await request(app).get(`/api/reports/${id}/download`).set(bearer(otherToken))).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/reports/${id}`).set(bearer(otherToken))).status).toBe(
      404,
    );
    const inbox = await request(app)
      .get('/api/notifications')
      .set(bearer(otherToken))
      .query({ type: 'report', limit: 50 });
    expect((inbox.body.data as { reportId: string }[]).some((row) => row.reportId === id)).toBe(
      false,
    );
  });

  it('treats a malformed report id as a validation error', async () => {
    const response = await request(app).get('/api/reports/not-an-id').set(bearer(accessToken));
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});
