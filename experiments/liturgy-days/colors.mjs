// The Days overlay's color choices on every day's map, one sheet a choice. Apply colors.patch, which
// reads the choice from the link, start a dev server, then:
// node experiments/liturgy-days/colors.mjs <dev server> <out dir>
import { chromium } from 'playwright';

const [server, out] = process.argv.slice(2);
const DAYS = ['weekday', 'shabbat', 'yom-tov', 'rosh-hashanah', 'yom-kippur'];
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const errors = [];
async function draw(variant) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 760 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('torahMap.visited', 'true'));
  const shots = [];
  for (const day of DAYS) {
    await page.goto(`${server}/liturgy/?day=${day}&overlay=days&variant=${variant}`);
    await page.locator('html[data-loaded]').waitFor({ state: 'attached' });
    await page.waitForTimeout(1500);
    shots.push((await page.screenshot()).toString('base64'));
  }
  const images = shots.map((s) => `<img style="width:100%" src="data:image/png;base64,${s}">`);
  await page.setViewportSize({ width: 1960, height: 600 });
  await page.setContent(
    `<body style="margin:0;background:#444;display:grid;grid-template-columns:1fr 1fr;gap:8px">${images.join('')}</body>`,
  );
  await page.screenshot({ path: `${out}/colors-${variant}.png`, fullPage: true });
}
await Promise.all(['a', 'b', 'c', 'd'].map(draw));
console.log('errors:', errors);
await browser.close();
