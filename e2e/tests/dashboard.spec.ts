import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.beforeEach(async ({ page }) => login(page));

test('dashboard shows the four summary cards with currency values', async ({ page }) => {
  for (const label of ['balance', 'revenue', 'expenses', 'savings']) {
    const card = page.getByTestId(`stat-${label}`);
    await expect(card).toBeVisible();
    await expect(card).toContainText(/\$[\d,]+/, { timeout: 10_000 });
  }
});

test('overview chart renders both series and the recent transactions list', async ({ page }) => {
  const chart = page.getByTestId('overview-chart');
  await expect(chart.locator('svg').first()).toBeVisible();
  await expect(chart.locator('path.recharts-line-curve')).toHaveCount(2, { timeout: 10_000 });
  await expect(page.getByTestId('recent-transactions').getByRole('listitem')).toHaveCount(5);
});
