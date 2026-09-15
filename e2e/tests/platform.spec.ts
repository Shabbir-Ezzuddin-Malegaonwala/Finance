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

const money = /\$[\d,]+\.\d{2}/;

test('wallet reconciles with the dashboard summary and lists a wallet per person', async () => {
  await page.getByTestId('nav-wallet').click();
  await expect(page).toHaveURL(/\/wallet/);
  await expect(page.getByTestId('wallet-balance')).toContainText('$49,498.75');
  await expect(page.getByTestId('wallet-paid')).toContainText(money);
  await expect(page.getByTestId('wallet-pending')).toContainText(money);
  await expect(page.getByTestId('wallet-user-card')).toHaveCount(4);
});

test('analytics renders every visualization and top lists', async () => {
  await page.getByTestId('nav-analytics').click();
  await expect(page).toHaveURL(/\/analytics/);
  await expect(page.getByTestId('analytics-trend').locator('path.recharts-line-curve')).toHaveCount(
    2,
    {
      timeout: 10_000,
    },
  );
  await expect(page.getByTestId('analytics-category').locator('svg').first()).toBeVisible();
  await expect(page.getByTestId('analytics-status').locator('svg').first()).toBeVisible();
  await expect(page.getByTestId('analytics-top-revenue').getByRole('listitem')).toHaveCount(5);
  await expect(page.getByTestId('analytics-top-expenses').getByRole('listitem')).toHaveCount(5);
});

test('analytics "export this view" generates a report and auto-downloads it', async () => {
  await page.getByRole('button', { name: /export this view/i }).click();
  const dialog = page.getByRole('dialog', { name: /export csv/i });
  await expect(dialog).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /generate/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  const content = readFileSync((await download.path())!, 'utf8');
  expect(content.charCodeAt(0)).toBe(0xfeff);
  await dialog.getByRole('tab', { name: /history/i }).click();
  await expect(page.getByTestId('report-row').first()).toContainText(/ready/i);
  await page.keyboard.press('Escape');
});

test('messages inbox: mark all read, mark unread and mark read drive the bell badge', async () => {
  await page.getByTestId('nav-messages').click();
  await expect(page).toHaveURL(/\/messages/);
  const firstRow = page.getByTestId('message-row').first();
  await expect(firstRow).toBeVisible();
  await page.getByRole('button', { name: /mark all as read/i }).click();
  await expect(page.getByTestId('bell-badge')).toHaveCount(0);
  await expect(page.getByTestId('message-unread-dot')).toHaveCount(0);
  await firstRow.getByRole('button', { name: /mark as unread/i }).click();
  await expect(page.getByTestId('bell-badge')).toHaveText('1');
  await expect(firstRow.getByTestId('message-unread-dot')).toHaveCount(1);
  await firstRow.getByRole('button', { name: /mark as read/i }).click();
  await expect(page.getByTestId('bell-badge')).toHaveCount(0);
});

test('settings persist and change how dates render in the table', async () => {
  await page.getByTestId('nav-settings').click();
  await expect(page).toHaveURL(/\/settings/);
  try {
    await page.getByLabel(/date format/i).click();
    await page.getByRole('option', { name: '2024-04-20' }).click();
    await expect(page.getByTestId('settings-preview-date')).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
    await page.getByRole('button', { name: /save preferences/i }).click();
    await expect(page.getByRole('status').filter({ hasText: /saved/i }).first()).toBeVisible();
    await page.getByTestId('nav-transactions').click();
    await expect(page.getByTestId('transaction-row').first()).toContainText(/\d{4}-\d{2}-\d{2}/);
  } finally {
    await page.getByTestId('nav-settings').click();
    await page.getByRole('button', { name: /reset to defaults/i }).click();
    await page.getByRole('button', { name: /save preferences/i }).click();
    await expect(page.getByRole('status').filter({ hasText: /saved/i }).first()).toBeVisible();
  }
});

test('personal page lists the current session and changes the password end to end', async () => {
  await page.getByTestId('nav-personal').click();
  await expect(page).toHaveURL(/\/personal/);
  await expect(page.getByTestId('profile-name')).toContainText(/analyst/i);
  await expect(page.getByTestId('session-current')).toHaveCount(1);
  await page.getByLabel('Current password').fill('wrong-password');
  await page.getByLabel('New password', { exact: true }).fill('Analyst@456');
  await page.getByLabel('Confirm new password').fill('Analyst@456');
  await page.getByRole('button', { name: /change password/i }).click();
  await expect(page.getByText(/current password is incorrect/i)).toBeVisible();
  await page.getByLabel('Current password').fill('Analyst@123');
  await page.getByRole('button', { name: /change password/i }).click();
  await expect(page.getByRole('status').filter({ hasText: /password/i }).first()).toBeVisible();
  try {
    await page.getByLabel('Current password').fill('Analyst@456');
    await page.getByLabel('New password', { exact: true }).fill('Analyst@123');
    await page.getByLabel('Confirm new password').fill('Analyst@123');
    await page.getByRole('button', { name: /change password/i }).click();
    await expect(page.getByRole('status').filter({ hasText: /password/i }).first()).toBeVisible();
  } catch {
    await page.request.patch('http://localhost:4000/api/users/me/password', {
      headers: { authorization: `Bearer ${await page.evaluate(() => sessionStorage.getItem('accessToken') ?? '')}` },
      data: { currentPassword: 'Analyst@456', newPassword: 'Analyst@123' },
    }).catch(() => {});
    throw arguments[0];
  }
});

test('dashboard shows the restored category breakdown', async () => {
  await page.getByTestId('nav-dashboard').click();
  await expect(page.getByTestId('dashboard-breakdown')).toContainText('$546,408.25');
});
