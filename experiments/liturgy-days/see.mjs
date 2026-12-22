// Pictures of the Days overlay on each day's map and of its popup, against a running dev server:
// node experiments/liturgy-days/see.mjs <dev server> <out dir>
import { chromium, devices } from 'playwright';

const [server, out] = process.argv.slice(2);
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const errors = [];
async function open(link, phone) {
  const context = await browser.newContext(
    phone ? devices['iPhone 13'] : { viewport: { width: 1200, height: 760 } },
  );
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${link}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${link}: ${m.text()}`));
  await page.addInitScript(() => localStorage.setItem('torahMap.visited', 'true'));
  await page.goto(`${server}/liturgy/?${link}`);
  await page.locator('html[data-loaded]').waitFor({ state: 'attached' });
  await page.waitForTimeout(1500);
  return page;
}
const shot = async (name, link, phone) => {
  const page = await open(link, phone);
  await page.screenshot({ path: `${out}/${name}.png` });
  return page;
};
for (const day of ['weekday', 'shabbat', 'yom-tov', 'rosh-hashanah', 'yom-kippur'])
  await shot(day, `day=${day}&overlay=days`);
await shot('phone', 'day=weekday&overlay=days&at=shacharit.622&zoom=3', true);
await shot('one-place', 'day=weekday&overlay=days&at=maariv.39&zoom=3');
await shot('tefillin', 'day=weekday&overlay=days&at=shacharit.45&zoom=3');
const page = await shot(
  'popup',
  'day=weekday&overlay=days&at=shacharit.622&zoom=3&search=%D7%9E%D7%92%D7%9F',
);
await page.locator('.other-days a', { hasText: 'Musaf' }).first().click();
await page.waitForURL(/day=shabbat/);
await page.locator('.other-days').waitFor();
await page.waitForTimeout(1500);
console.log('after the link:', decodeURIComponent(page.url()));
await page.screenshot({ path: `${out}/followed.png` });
await page.goBack();
await page.locator('.other-days').waitFor();
console.log('after Back:', decodeURIComponent(page.url()));
await page.locator('#popup .close-btn').click();
await page.mouse.move(850, 420);
for (let x = 700; x < 1000 && !(await page.locator('#popup.visible').count()); x += 7)
  await page.mouse.move(x, 400).then(() => page.waitForTimeout(200));
await page.screenshot({ path: `${out}/hover.png` });
console.log('pointed at:', await page.locator('#popup .overlay-info').textContent());
console.log('errors:', errors);
await browser.close();
