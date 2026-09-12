import { test, expect } from '@playwright/test';
import { login } from './helpers';

test('mobile layout uses a drawer for navigation and stacked cards for transactions', async ({
  page,
}) => {
  await login(page);
  await page.getByRole('button', { name: /open menu/i }).click();
  await page.getByRole('link', { name: /transactions/i }).click();
  await expect(page).toHaveURL(/\/transactions/);
  await expect(page.getByTestId('transaction-card').first()).toBeVisible();
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflows).toBe(false);
});
