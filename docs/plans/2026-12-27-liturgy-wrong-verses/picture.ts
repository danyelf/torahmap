// Draws the Liturgy overlay around a verse, as shipped and with the prototype's verses.json.
//   node picture.ts <origin> <verses-after.json> <verse id> <out prefix>
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [origin, after, verse, out] = process.argv.slice(2);
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
for (const which of ['before', 'after']) {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 640 },
    deviceScaleFactor: 2,
  });
  if (which === 'after')
    await page.route('**/data/liturgy/verses.json*', (r) =>
      r.fulfill({ contentType: 'application/json', body: readFileSync(after, 'utf8') }),
    );
  await page.goto(`${origin}/?overlay=liturgy&verse=${verse}&zoom=3.5`);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}-${which}.png` });
  await page.close();
}
await browser.close();
