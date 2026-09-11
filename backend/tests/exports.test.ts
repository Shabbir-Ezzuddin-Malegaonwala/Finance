import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { UserModel } from '../src/modules/auth/user.model.js';
import { TransactionModel } from '../src/modules/transactions/transaction.model.js';
import { seed } from '../src/scripts/seed.js';
import { bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';
import { fixtureRows } from './helpers/fixture.js';

const app = createApp();

useTestDb();

const BOM = Buffer.from([0xef, 0xbb, 0xbf]);

const exportCsv = (accessToken: string, body: unknown) =>
  request(app)
    .post('/api/exports/transactions')
    .set(bearer(accessToken))
    .send(body as object)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => callback(null, Buffer.concat(chunks)));
    });

const csvLines = (body: Buffer) => body.subarray(BOM.length).toString('utf8').split('\r\n');

const insertUserWithTransaction = async (userId: string, name: string, id: number) => {
  await UserModel.create({
    userId,
    name,
    email: `${userId}@loopr.finance`,
    avatarUrl: 'https://example.com/a.png',
    role: 'member',
  });
  await TransactionModel.create({
    id,
    date: new Date('2024-05-05T10:00:00Z'),
    amount: 12.5,
    category: 'Revenue',
    status: 'Paid',
    userId,
    userProfile: 'https://example.com/a.png',
  });
};

describe('exports', () => {
  let accessToken: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken } = await loginAsAnalyst(app));
  });

  it('responds with text/csv and a content-disposition filename', async () => {
    const response = await exportCsv(accessToken, {
      columns: ['id', 'date'],
      filename: 'my report 2024!',
    });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers['content-disposition']).toBe('attachment; filename="myreport2024.csv"');
    expect(response.headers['x-row-count']).toBe(String(fixtureRows.length));
  });

  it('starts the body with the UTF-8 BOM and uses CRLF line endings', async () => {
    const response = await exportCsv(accessToken, { columns: ['id'] });
    const body = response.body as Buffer;

    expect(body.subarray(0, 3).equals(BOM)).toBe(true);
    expect(body.toString('utf8')).toContain('\r\n');
    expect(csvLines(body).filter(Boolean)).toHaveLength(fixtureRows.length + 1);
  });

  it('writes human labels as the header row in the requested column order', async () => {
    const response = await exportCsv(accessToken, {
      columns: ['userName', 'amount', 'id', 'status'],
    });

    expect(csvLines(response.body as Buffer)[0]).toBe('User Name,Amount,ID,Status');
  });

  it('quotes a value containing a comma and a double quote per RFC-4180', async () => {
    await insertUserWithTransaction('user_900', 'Smith, "Jr"', 9001);
    const response = await exportCsv(accessToken, {
      columns: ['id', 'userName'],
      filters: { userId: 'user_900' },
    });

    expect(csvLines(response.body as Buffer)[1]).toBe('9001,"Smith, ""Jr"""');
  });

  it('guards cells starting with = against CSV injection', async () => {
    await insertUserWithTransaction('user_901', '=SUM(A1:A9)', 9002);
    const response = await exportCsv(accessToken, {
      columns: ['id', 'userName'],
      filters: { userId: 'user_901' },
    });

    expect(csvLines(response.body as Buffer)[1]).toBe("9002,'=SUM(A1:A9)");
  });

  it('returns a header-only CSV with X-Row-Count 0 when nothing matches', async () => {
    const response = await exportCsv(accessToken, {
      columns: ['id', 'amount'],
      filters: { amountMax: 0.01 },
    });

    expect(response.status).toBe(200);
    expect(response.headers['x-row-count']).toBe('0');
    expect(csvLines(response.body as Buffer)).toEqual(['ID,Amount', '']);
  });

  it('rejects an empty columns array with EXPORT_NO_COLUMNS', async () => {
    const response = await request(app)
      .post('/api/exports/transactions')
      .set(bearer(accessToken))
      .send({ columns: [] });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('EXPORT_NO_COLUMNS');
  });

  it('rejects an unknown column name with VALIDATION_FAILED', async () => {
    const response = await request(app)
      .post('/api/exports/transactions')
      .set(bearer(accessToken))
      .send({ columns: ['id', 'passwordHash'] });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('applies the same filters and sort as the transactions table', async () => {
    const filters = {
      category: 'Expense',
      status: 'Pending',
      userId: 'user_002',
      sort: 'amount',
      order: 'asc',
    };
    const response = await exportCsv(accessToken, { columns: ['id', 'amount'], filters });
    const expected = fixtureRows
      .filter(
        (row) =>
          row.category === 'Expense' && row.status === 'Pending' && row.userId === 'user_002',
      )
      .sort((left, right) => left.amount - right.amount || left.id - right.id);
    const lines = csvLines(response.body as Buffer).filter(Boolean);

    expect(response.headers['x-row-count']).toBe(String(expected.length));
    expect(lines.slice(1)).toEqual(expected.map((row) => `${row.id},${row.amount.toFixed(2)}`));
  });
});
