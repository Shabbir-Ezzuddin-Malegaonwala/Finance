import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const outDir = process.env.SHOT_DIR ?? '../docs/verification';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();

async function login(page) {
  await page.goto(`${baseURL}/login`);
  await page.getByLabel('Email').fill('analyst@loopr.finance');
  await page.getByLabel('Password').fill('Analyst@123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await page.waitForTimeout(2500);
}

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await desktop.newPage();
await page.goto(`${baseURL}/login`);
await page.screenshot({ path: `${outDir}/login.png` });
await login(page);
await page.screenshot({ path: `${outDir}/dashboard.png` });
await page.screenshot({ path: `${outDir}/dashboard-full.png`, fullPage: true });
const chart = page.getByTestId('overview-chart');
const box = await chart.boundingBox();
await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
await page.waitForTimeout(600);
await chart.screenshot({ path: `${outDir}/overview-hover.png` });
await page.goto(`${baseURL}/transactions`);
await page.getByTestId('transactions-table').waitFor();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${outDir}/transactions.png`, fullPage: true });
await page.getByRole('button', { name: /^export/i }).click();
await page.getByRole('dialog', { name: /export csv/i }).waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/export-modal.png` });
for (const [route, name] of [['wallet', 'wallet'], ['analytics', 'analytics'], ['personal', 'personal'], ['messages', 'messages'], ['settings', 'settings']]) {
  await page.goto(`${baseURL}/${route}`);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
}
await desktop.close();

const mobile = await browser.newContext({ ...devices['Pixel 7'] });
const mpage = await mobile.newPage();
await login(mpage);
await mpage.screenshot({ path: `${outDir}/mobile-dashboard.png`, fullPage: true });
await mpage.getByRole('button', { name: /open menu/i }).click();
await mpage.waitForTimeout(500);
await mpage.screenshot({ path: `${outDir}/mobile-drawer.png` });
await mpage.keyboard.press('Escape');
await mpage.goto(`${baseURL}/transactions`);
await mpage.getByTestId('transaction-card').first().waitFor();
await mpage.waitForTimeout(800);
await mpage.screenshot({ path: `${outDir}/mobile-transactions.png`, fullPage: true });
await mobile.close();
await browser.close();
console.log(`screenshots written to ${outDir}`);
