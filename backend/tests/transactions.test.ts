import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seed } from '../src/scripts/seed.js';
import { bearer, loginAsAnalyst } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';
import { fixtureRows, rowsBetween, type FixtureRow } from './helpers/fixture.js';

const app = createApp();

useTestDb();

type TransactionPayload = FixtureRow & { date: string; userName: string; userProfile: string };

const listTransactions = (accessToken: string, query: Record<string, string | number> = {}) =>
  request(app).get('/api/transactions').set(bearer(accessToken)).query(query);

const isSorted = (values: (number | string)[], order: 'asc' | 'desc') =>
  values.every(
    (value, index) =>
      index === 0 || (order === 'asc' ? value >= values[index - 1]! : value <= values[index - 1]!),
  );

describe('transactions', () => {
  let accessToken: string;

  beforeEach(async () => {
    await seed();
    ({ accessToken } = await loginAsAnalyst(app));
  });

  it('returns the default page with the documented meta shape and joined userName', async () => {
    const response = await listTransactions(accessToken);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(10);
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: fixtureRows.length,
      totalPages: Math.ceil(fixtureRows.length / 10),
      sort: 'date',
      order: 'desc',
      filters: {},
    });
    expect(response.body.data[0]).toMatchObject({
      id: expect.any(Number),
      date: expect.any(String),
      amount: expect.any(Number),
      userId: expect.stringMatching(/^user_\d{3}$/),
      userName: expect.any(String),
      userProfile: expect.any(String),
    });
  });

  it('rejects limit above 100 with VALIDATION_FAILED', async () => {
    const response = await listTransactions(accessToken, { limit: 101 });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.context.issues[0].path).toBe('limit');
  });

  it('clamps a page beyond the last page and reports the clamped page in meta', async () => {
    const response = await listTransactions(accessToken, { page: 999, limit: 50 });
    const lastPage = Math.ceil(fixtureRows.length / 50);

    expect(response.status).toBe(200);
    expect(response.body.meta.page).toBe(lastPage);
    expect(response.body.meta.totalPages).toBe(lastPage);
    expect(response.body.data).toHaveLength(fixtureRows.length - (lastPage - 1) * 50);
  });

  it('filters by category', async () => {
    const response = await listTransactions(accessToken, { category: 'Revenue', limit: 100 });
    const rows = response.body.data as TransactionPayload[];

    expect(response.body.meta.total).toBe(
      fixtureRows.filter((row) => row.category === 'Revenue').length,
    );
    expect(rows.every((row) => row.category === 'Revenue')).toBe(true);
    expect(response.body.meta.filters).toEqual({ category: ['Revenue'] });
  });

  it('filters by status', async () => {
    const response = await listTransactions(accessToken, { status: 'Pending' });

    expect(response.body.meta.total).toBe(
      fixtureRows.filter((row) => row.status === 'Pending').length,
    );
  });

  it('filters by a comma-separated userId list', async () => {
    const response = await listTransactions(accessToken, { userId: 'user_001,user_004' });

    expect(response.body.meta.total).toBe(
      fixtureRows.filter((row) => ['user_001', 'user_004'].includes(row.userId)).length,
    );
  });

  it('filters by an inclusive UTC date range', async () => {
    const response = await listTransactions(accessToken, {
      dateFrom: '2024-03-01',
      dateTo: '2024-03-31',
    });

    expect(response.body.meta.total).toBe(
      rowsBetween(fixtureRows, Date.UTC(2024, 2, 1), Date.UTC(2024, 3, 1)).length,
    );
  });

  it('filters by an inclusive amount range', async () => {
    const response = await listTransactions(accessToken, { amountMin: 1000, amountMax: 2000 });

    expect(response.body.meta.total).toBe(
      fixtureRows.filter((row) => row.amount >= 1000 && row.amount <= 2000).length,
    );
  });

  it('applies combined filters together', async () => {
    const response = await listTransactions(accessToken, {
      category: 'Expense',
      status: 'Paid',
      userId: 'user_002',
      dateFrom: '2024-01-01',
      dateTo: '2024-06-30',
      amountMin: 500,
    });
    const expected = rowsBetween(fixtureRows, Date.UTC(2024, 0, 1), Date.UTC(2024, 6, 1)).filter(
      (row) =>
        row.category === 'Expense' &&
        row.status === 'Paid' &&
        row.userId === 'user_002' &&
        row.amount >= 500,
    );

    expect(response.body.meta.total).toBe(expected.length);
  });

  it.each([
    ['date', 'asc'],
    ['date', 'desc'],
    ['amount', 'asc'],
    ['amount', 'desc'],
  ] as const)('sorts by %s %s', async (sort, order) => {
    const response = await listTransactions(accessToken, { sort, order, limit: 100 });
    const rows = response.body.data as TransactionPayload[];

    expect(response.status).toBe(200);
    expect(
      isSorted(
        rows.map((row) => (sort === 'date' ? Date.parse(row.date) : row.amount)),
        order,
      ),
    ).toBe(true);
  });

  it('rejects an unknown sort field with VALIDATION_FAILED', async () => {
    const response = await listTransactions(accessToken, { sort: 'password' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('searches text case-insensitively across status, category, userId and userName', async () => {
    const byStatus = await listTransactions(accessToken, { q: 'pend' });
    const byCategory = await listTransactions(accessToken, { q: 'REVENUE' });
    const byUserId = await listTransactions(accessToken, { q: 'user_003' });
    const byUserName = await listTransactions(accessToken, { q: 'aarav' });

    expect(byStatus.body.meta.total).toBe(
      fixtureRows.filter((row) => row.status === 'Pending').length,
    );
    expect(byCategory.body.meta.total).toBe(
      fixtureRows.filter((row) => row.category === 'Revenue').length,
    );
    expect(byUserId.body.meta.total).toBe(
      fixtureRows.filter((row) => row.userId === 'user_003').length,
    );
    expect(byUserName.body.meta.total).toBe(
      fixtureRows.filter((row) => row.userId === 'user_001').length,
    );
  });

  it('matches a numeric search against transaction id and amount exactly', async () => {
    const response = await listTransactions(accessToken, { q: '42', limit: 100 });
    const rows = response.body.data as TransactionPayload[];

    expect(response.body.meta.total).toBe(
      fixtureRows.filter((row) => row.id === 42 || row.amount === 42).length,
    );
    expect(rows.some((row) => row.id === 42)).toBe(true);
  });

  it('escapes regex metacharacters in the search term instead of throwing', async () => {
    const response = await listTransactions(accessToken, { q: '(.*' });

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(0);
  });

  it('rejects dateFrom after dateTo with VALIDATION_FAILED', async () => {
    const response = await listTransactions(accessToken, {
      dateFrom: '2024-06-01',
      dateTo: '2024-01-01',
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.context.issues[0].path).toBe('dateFrom');
  });

  it('rejects amountMin above amountMax with VALIDATION_FAILED', async () => {
    const response = await listTransactions(accessToken, { amountMin: 500, amountMax: 100 });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.context.issues[0].path).toBe('amountMin');
  });

  it('returns a single transaction by id with the joined userName', async () => {
    const response = await request(app).get('/api/transactions/1').set(bearer(accessToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: 1,
      userId: 'user_001',
      userName: 'Aarav Mehta',
      amount: 1500,
      date: '2024-01-15T08:34:12.000Z',
    });
  });

  it('returns TRANSACTION_NOT_FOUND for an unknown id', async () => {
    const response = await request(app).get('/api/transactions/999999').set(bearer(accessToken));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('TRANSACTION_NOT_FOUND');
  });

  it('lists the distinct transaction users for the filter', async () => {
    const response = await request(app).get('/api/transactions/users').set(bearer(accessToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { userId: 'user_001', name: 'Aarav Mehta', avatarUrl: expect.any(String) },
      { userId: 'user_002', name: 'Priya Nair', avatarUrl: expect.any(String) },
      { userId: 'user_003', name: 'Rohan Iyer', avatarUrl: expect.any(String) },
      { userId: 'user_004', name: 'Sara Khan', avatarUrl: expect.any(String) },
    ]);
  });

  it('treats empty amount params as absent instead of zero', async () => {
    const { accessToken } = await loginAsAnalyst(app);
    const response = await request(app)
      .get('/api/transactions?amountMin=&amountMax=')
      .set(bearer(accessToken));
    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(300);
  });

  it('only treats plain decimals as a numeric search', async () => {
    const { accessToken } = await loginAsAnalyst(app);
    const scientific = await request(app).get('/api/transactions?q=1e2').set(bearer(accessToken));
    expect(scientific.body.meta.total).toBe(0);
    const plain = await request(app).get('/api/transactions?q=100').set(bearer(accessToken));
    const rows = plain.body.data as { id: number; amount: number }[];
    expect(rows.every((row) => row.id === 100 || row.amount === 100)).toBe(true);
  });

  it('accepts a lowercase bearer scheme', async () => {
    const { accessToken } = await loginAsAnalyst(app);
    const response = await request(app)
      .get('/api/transactions?limit=1')
      .set('Authorization', `bearer ${accessToken}`);
    expect(response.status).toBe(200);
  });
});
