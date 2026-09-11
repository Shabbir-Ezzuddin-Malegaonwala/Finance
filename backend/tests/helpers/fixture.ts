import { readFileSync } from 'node:fs';

type DatasetRow = {
  id: number;
  date: string;
  amount: number;
  category: 'Revenue' | 'Expense';
  status: 'Paid' | 'Pending';
  user_id: string;
  user_profile: string;
};

export type FixtureRow = {
  id: number;
  date: Date;
  amount: number;
  category: 'Revenue' | 'Expense';
  status: 'Paid' | 'Pending';
  userId: string;
};

const dataset = JSON.parse(
  readFileSync(new URL('../../data/transactions.json', import.meta.url), 'utf8'),
) as DatasetRow[];

export const fixtureRows: FixtureRow[] = dataset.map((row) => ({
  id: row.id,
  date: new Date(row.date),
  amount: row.amount,
  category: row.category,
  status: row.status,
  userId: row.user_id,
}));

export const round2 = (value: number) => Math.round(value * 100) / 100;

export const sumAmounts = (rows: FixtureRow[]) =>
  round2(rows.reduce((sum, row) => sum + row.amount, 0));

export const rowsBetween = (rows: FixtureRow[], fromInclusive: number, toExclusive: number) =>
  rows.filter((row) => row.date.getTime() >= fromInclusive && row.date.getTime() < toExclusive);
