// Draws the search panel after a search that finds nothing, as it is and with each offer
// added to the page by hand: node docs/plans/2026-12-22-no-match-offers/mockup.mjs <dev server URL>
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const base = process.argv[2];
const MOCKUPS = [
  { file: 'today', typed: 'Beersheba', offers: [] },
  { file: 'name', typed: 'Beersheba', offers: ['Beer-sheba'] },
  { file: 'hebrew', typed: 'tzadik', offers: ['צדיק'] },
];

const browser = await chromium.launch();
for (const { file, typed, offers } of MOCKUPS) {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 520 },
    deviceScaleFactor: 2,
  });
  await page.goto(`${base}?search=${typed}`);
  await page.waitForSelector('.term-row');
  await page.waitForTimeout(4000);
  if (!(await page.locator('#search-input').isVisible()))
    await page.locator('.term-summary').click();
  await page.evaluate((list) => {
    if (!list.length) return;
    const line = document.createElement('div');
    line.style.cssText = 'margin-top:10px;font-size:14px';
    line.append('Try ');
    for (const word of list) {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.cssText =
        'font:inherit;padding:2px 8px;margin-left:4px;border:1px solid #555;border-radius:4px;background:#222;color:#fff';
      button.textContent = word;
      line.append(button);
    }
    const message = [...document.querySelectorAll('body *')].find(
      (el) => !el.children.length && el.textContent.trim() === 'No matching verses',
    );
    message.after(line);
  }, offers);
  await page.screenshot({
    path: join(import.meta.dirname, `${file}.png`),
    clip: { x: 0, y: 0, width: 640, height: 300 },
  });
  await page.close();
}
await browser.close();
