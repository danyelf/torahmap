// Draws in-place-*.png: the siddur, and under it the Tanakh map its verse link opens.
// On a Mac, with a dev server running: pnpm exec tsx <this file> <its address>
import { chromium, type Page } from '@playwright/test';

const [address] = process.argv.slice(2);
const SCREENS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone-upright', width: 390, height: 664 },
  { name: 'phone-sideways', width: 844, height: 390 },
];

const browser = await chromium.launch({ args: ['--use-angle=metal'] });
const png = async (page: Page) => (await page.screenshot()).toString('base64');

await Promise.all(
  SCREENS.map(async ({ name, width, height }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: 'reduce',
    });
    context.setDefaultTimeout(15_000);
    const page = await context.newPage();
    await page.goto(`${address}/siddur/?at=94`);
    await page.locator('html[data-loaded]').waitFor({ state: 'attached' });
    await page.waitForTimeout(500);
    const siddur = await png(page);
    const [opened] = await Promise.all([
      context.waitForEvent('page'),
      page.locator('.caption-verse a').click(),
    ]);
    await opened.locator('#popup.visible').waitFor();
    // The overlay's colors land after the popup.
    await opened.waitForTimeout(3000);
    console.log(name, opened.url());
    const map = await png(opened);
    const sheet = await context.newPage();
    const wide = width > height;
    await sheet.setViewportSize(
      wide ? { width, height: 2 * height + 8 } : { width: 2 * width + 8, height },
    );
    await sheet.setContent(
      `<body style="margin:0;display:flex;gap:8px;background:#fff;flex-direction:${wide ? 'column' : 'row'}">` +
        [siddur, map].map((shot) => `<img src="data:image/png;base64,${shot}">`).join(''),
    );
    await sheet.screenshot({ path: new URL(`in-place-${name}.png`, import.meta.url).pathname });
  }),
);
await browser.close();
