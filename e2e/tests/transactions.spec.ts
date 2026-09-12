import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await login(page);
});
test.afterAll(async () => page.close());
test.beforeEach(async () => {
  await page.goto('/transactions');
  await expect(page.getByTestId('transactions-table')).toBeVisible({ timeout: 15_000 });
});

test('paginates 10 rows by default and reports the total', async () => {
  await expect(page.getByTestId('transaction-row')).toHaveCount(10);
  await expect(page.getByTestId('pagination-summary')).toContainText(/1.*10.*of 300/);
});

test('filters by status and category and keeps the state in the URL', async () => {
  await page.getByTestId('filter-status').click();
  await page.getByRole('option', { name: /pending/i }).click();
  await page.keyboard.press('Escape');
  await page.getByTestId('filter-category').click();
  await page.getByRole('option', { name: /expense/i }).click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/status=Pending/);
  await expect(page).toHaveURL(/category=Expense/);
  const rows = page.getByTestId('transaction-row');
  await expect(rows.first()).toBeVisible();
  const statuses = await rows.getByTestId('status-chip').allInnerTexts();
  expect(statuses.every((status) => /pending/i.test(status))).toBe(true);
});

test('sorts by amount ascending then descending with aria-sort indicators', async () => {
  const header = page.getByRole('columnheader', { name: /amount/i });
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', /ascending|descending/);
  const firstDirection = await header.getAttribute('aria-sort');
  await expect(page).toHaveURL(/sort=amount/);
  const firstAmount = await page
    .getByTestId('transaction-row')
    .first()
    .getByTestId('amount')
    .innerText();
  await header.getByRole('button').click();
  const secondDirection = firstDirection === 'ascending' ? 'descending' : 'ascending';
  await expect(header).toHaveAttribute('aria-sort', secondDirection);
  await expect(page.getByTestId('transaction-row').first().getByTestId('amount')).not.toHaveText(
    firstAmount,
  );
});

test('search narrows rows and an unmatched query shows the empty state', async () => {
  await page.getByPlaceholder(/search for anything/i).fill('user_002');
  await expect(page).toHaveURL(/q=user_002/);
  await expect(page.getByTestId('pagination-summary')).toContainText(/of 77/);
  await page.getByPlaceholder(/search for anything/i).fill('zzz-no-match');
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await page
    .getByTestId('empty-state')
    .getByRole('button', { name: /clear filters/i })
    .click();
  await expect(page.getByTestId('transaction-row')).toHaveCount(10);
});

test('export modal generates a CSV with the chosen columns and auto-downloads it', async () => {
  await page.getByRole('button', { name: /^export/i }).click();
  const dialog = page.getByRole('dialog', { name: /export csv/i });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /finance summary/i }).click();
  await dialog.getByLabel(/file ?name/i).fill('e2e-export');
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /generate/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('e2e-export.csv');
  const content = readFileSync((await download.path())!, 'utf8');
  expect(content.charCodeAt(0)).toBe(0xfeff);
  const lines = content.slice(1).trim().split('\r\n');
  expect(lines[0]).toBe('Date,Amount,Category,Status');
  expect(lines).toHaveLength(301);
  await expect(page.getByRole('status').filter({ hasText: /exported/i })).toContainText(
    /exported 300 rows/i,
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('global topbar search deep-links into the transactions filter', async () => {
  await page.goto('/');
  await page.getByRole('search').getByRole('searchbox').fill('user_003');
  await page.getByRole('search').getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/\/transactions\?q=user_003/);
  await expect(page.getByTestId('pagination-summary')).toContainText(/of 74/);
});
