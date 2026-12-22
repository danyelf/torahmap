// THROWAWAY, with apps/siddur/src/barPrototype.ts: swipes each prototype on an emulated phone held
// sideways and draws it. The browser's bar is pretended: the page is told its window is 50px shorter.
// node scripts/siddur/bar-mock.ts <dev server address> <folder for the pictures>
import { chromium } from '@playwright/test';

const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader'] });

async function look(way: string): Promise<void> {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(way, 'ERROR', e.message));
  await page.addInitScript(() => {
    let bar = 50;
    const real = Object.getOwnPropertyDescriptor(window, 'innerHeight')!.get!;
    Object.defineProperty(window, 'innerHeight', { get: () => real.call(window) - bar });
    window.addEventListener('scroll', () => {
      if (window.scrollY > 30) bar = 0;
    });
  });
  await page.goto(`${base}/siddur/?at=93${way && `&bar=${way}`}`);
  await page.locator('html[data-loaded]').waitFor({ state: 'attached', timeout: 50_000 });
  await page.screenshot({ path: `${out}/${way || 'today'}-before.png` });
  const cdp = await context.newCDPSession(page);
  const swipe = async (x: number, y: number) => {
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at === undefined ? [] : [{ x, y: at }],
      });
    await send('touchStart', y);
    for (let i = 1; i <= 10; i++) await send('touchMove', y - i * 12);
    await send('touchEnd');
    await page.waitForTimeout(700);
    return page.evaluate(() => Math.round(window.scrollY));
  };
  const caption = (await page.locator('.player-caption').boundingBox())!;
  console.log(way || 'today', 'swipe on the map: scrolled', await swipe(300, 200));
  await page.evaluate(() => window.scrollTo(0, 0));
  console.log(way || 'today', 'swipe on the caption: scrolled', await swipe(300, caption.y + 10));
  console.log(way || 'today', 'swipe on the map again: scrolled', await swipe(300, 200));
  await page.screenshot({ path: `${out}/${way || 'today'}-after.png` });
  await context.close();
}

await Promise.all(['', 'layer', 'player'].map(look));
await browser.close();
