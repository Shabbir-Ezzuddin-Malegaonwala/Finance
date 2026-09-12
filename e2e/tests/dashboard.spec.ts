import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await login(page);
});
test.afterAll(async () => page.close());

test('dashboard shows the four summary cards with currency values', async () => {
  for (const label of ['balance', 'revenue', 'expenses', 'savings']) {
    const card = page.getByTestId(`stat-${label}`);
    await expect(card).toBeVisible();
    await expect(card).toContainText(/\$[\d,]+/, { timeout: 10_000 });
  }
});

test('overview chart renders both series and the recent transactions list', async () => {
  const chart = page.getByTestId('overview-chart');
  await expect(chart.locator('svg').first()).toBeVisible();
  await expect(chart.locator('path.recharts-line-curve')).toHaveCount(2, { timeout: 10_000 });
  await expect(page.getByTestId('recent-transactions').getByRole('listitem')).toHaveCount(3);
});

test('dashboard has the transactions section with search, date range and a 10-row table', async () => {
  const section = page.getByTestId('transactions-table');
  await expect(section).toBeVisible();
  await expect(page.getByTestId('transaction-row')).toHaveCount(10);
  await expect(page.getByPlaceholder(/search for anything/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /date range/i })).toBeVisible();
  await expect(page.getByTestId('transaction-row').first().locator('img')).toHaveAttribute(
    'src',
    /pravatar/,
  );
});
