import { expect, type Page } from '@playwright/test';

export const analyst = { email: 'analyst@loopr.finance', password: 'Analyst@123' };

export async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(analyst.email);
  await page.getByLabel(/password/i).fill(analyst.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
}
