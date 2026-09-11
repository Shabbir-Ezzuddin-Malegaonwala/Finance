import { test, expect } from '@playwright/test';
import { analyst, login } from './helpers';

test('protected route redirects to login when signed out', async ({ page }) => {
  await page.goto('/transactions');
  await expect(page).toHaveURL(/\/login/);
});

test('wrong password shows an alert chip and stays on login', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(analyst.email);
  await page.getByLabel(/password/i).fill('wrong-password');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('status')).toContainText(/incorrect/i);
  await expect(page).toHaveURL(/\/login/);
});

test('login, session survives reload, logout returns to login', async ({ page }) => {
  await login(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: /log out/i }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
});
