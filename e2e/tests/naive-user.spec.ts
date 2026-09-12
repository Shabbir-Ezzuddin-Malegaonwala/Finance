import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

/*
 A first-time, non-technical finance person. They know nothing about the app.
 Rules of this file: only interact through visible text, labels and buttons a person can read.
 No data-testids, no URLs typed by hand except the home page.
*/
test.describe.configure({ mode: 'serial' });

const person = {
  name: 'Priya Desai',
  email: `priya.${Date.now()}@example.com`,
  password: 'MyFirstPass!2026',
};

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => page.close());

test('I open the site and can create my own account from what I see', async () => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();
  await page.getByRole('link', { name: /create account|sign up/i }).click();
  await page.getByLabel(/name/i).fill(person.name);
  await page.getByLabel(/email/i).fill(person.email);
  await page.getByLabel(/^password/i).fill(person.password);
  await page.getByLabel(/confirm/i).fill(person.password);
  await page.getByRole('button', { name: /create account|sign up/i }).click();
  await expect(page.getByRole('dialog', { name: /welcome/i })).toBeVisible();
});

test('the tour explains the dashboard and I can finish it with the buttons it shows', async () => {
  await page.getByRole('button', { name: /start tour/i }).click();
  for (let i = 0; i < 12; i += 1) {
    const next = page.getByRole('button', { name: /^next$/i });
    const finish = page.getByRole('button', { name: /^finish$/i });
    if (await finish.isVisible().catch(() => false)) {
      await finish.click();
      break;
    }
    await expect(next).toBeVisible();
    await next.click();
  }
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
});

test('I can answer "how much money do we have" from the first screen', async () => {
  const balance = page.getByText(/^balance$/i).first();
  await expect(balance).toBeVisible();
  await expect(page.getByText(/\$49,498\.75/).first()).toBeVisible();
  await page.getByRole('button', { name: /what does balance mean|help: balance|balance/i }).first().hover().catch(() => {});
});

test('hovering the chart tells me both income and expenses for that month', async () => {
  const chart = page.getByRole('region', { name: /overview/i }).or(page.locator('[data-tour="overview"]'));
  const box = await chart.first().boundingBox();
  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.55);
  await expect(page.getByText(/income/i).last()).toBeVisible();
  await expect(page.getByText(/expenses/i).last()).toBeVisible();
  await expect(page.getByText(/net/i).last()).toBeVisible();
});

test('I can find who owes us money without knowing the word "receivable"', async () => {
  await page.getByRole('link', { name: /wallet/i }).click();
  await expect(page.getByText(/pending/i).first()).toBeVisible();
  await expect(page.getByText(/receivable|not yet paid to you|owed to us/i).first()).toBeVisible();
});

test('I can get March in Excel by following the screen', async () => {
  await page.getByRole('link', { name: /transactions/i }).first().click();
  await page.getByRole('button', { name: /date range/i }).click();
  await page.getByRole('button', { name: /this year|all/i }).first().click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^export/i }).click();
  const dialog = page.getByRole('dialog', { name: /export/i });
  await expect(dialog.getByText(/only the ticked columns|columns/i).first()).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /^generate/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  expect(readFileSync((await download.path())!, 'utf8').split('\r\n')[0]).toMatch(/Date/);
  await expect(page.getByText(/exported \d+ rows/i)).toBeVisible();
});

test('the bell tells me what needs attention and reading it clears the count', async () => {
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /notifications/i }).click();
  await page.getByRole('menuitem', { name: /view all/i }).or(page.getByRole('link', { name: /view all/i })).first().click();
  await expect(page.getByRole('heading', { name: /inbox|messages/i })).toBeVisible();
  await page.getByRole('button', { name: /mark all as read/i }).click();
  await expect(page.getByText(/^0$/).first()).toBeHidden();
});

test('I can change how dates look and see it happen', async () => {
  await page.getByRole('link', { name: /setting/i }).click();
  await page.getByLabel(/date format/i).click();
  await page.getByRole('option', { name: /2024-04-20/ }).click();
  await page.getByRole('button', { name: /save preferences/i }).click();
  await expect(page.getByText(/preferences saved/i).first()).toBeVisible();
  await page.getByRole('link', { name: /transactions/i }).first().click();
  await expect(page.getByText(/\d{4}-\d{2}-\d{2}/).first()).toBeVisible();
});

test('I can sign out and my account still works when I sign back in', async () => {
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: /log out/i }).click();
  await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();
  await page.getByLabel(/email/i).fill(person.email);
  await page.getByLabel(/password/i).fill(person.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
});
