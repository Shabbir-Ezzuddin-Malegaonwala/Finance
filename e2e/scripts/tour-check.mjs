import { chromium } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const viewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];
const browser = await chromium.launch();
const problems = [];

for (const viewport of viewports) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${baseURL}/login`);
  await page.getByLabel('Email').fill('analyst@loopr.finance');
  await page.getByLabel('Password').fill('Analyst@123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByTestId('tour-welcome').waitFor({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Start tour' }).click();
  for (let step = 1; step <= 12; step += 1) {
    const popover = page.getByTestId('tour-popover');
    const finish = page.getByTestId('tour-finish');
    await Promise.race([popover.waitFor({ timeout: 5000 }), finish.waitFor({ timeout: 5000 })]).catch(() => {});
    if (await finish.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Finish' }).click();
      break;
    }
    const box = await popover.boundingBox();
    const label = await page.getByTestId('tour-step').innerText().catch(() => `step ${step}`);
    const inside =
      box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height;
    const nextVisible = await page.getByTestId('tour-next').isVisible().catch(() => false);
    if (!inside || !nextVisible) {
      problems.push({ viewport, label, box, nextVisible });
      await page.screenshot({ path: `../docs/verification/tour-problem-${viewport.width}-${step}.png` });
    }
    await page.getByTestId('tour-next').click({ timeout: 3000 }).catch(async () => {
      problems.push({ viewport, label, box, nextVisible, error: 'next not clickable' });
    });
  }
  await context.close();
}
await browser.close();
console.log(JSON.stringify({ problems }, null, 1));
