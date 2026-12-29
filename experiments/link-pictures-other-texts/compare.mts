// Screenshots the same links on the real maps and puts each above its painted picture:
//   pnpm exec tsx experiments/link-pictures-other-texts/compare.mts <dev server> <folder paint.mts wrote>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { LINKS } from './links.mts';

const [server, dir] = process.argv.slice(2);
const HIDE =
  '#panel,#menu-toggle,#map-legend,#zoom-controls,#popup{display:none!important}' +
  ':root{--map-left:0px!important}#canvas{width:100vw!important;height:100vh!important}';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const viewport = { width: 1200, height: 630 };
// Three at a time: more, and the maps drawn without a graphics card time out.
const queue = [...LINKS];
async function next(): Promise<void> {
  const link = queue.shift();
  if (!link) return;
  const { name, text, query } = link;
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.route(
    (url) => url.pathname === `/${text}/`,
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace('</head>', `<style>${HIDE}</style></head>`),
      });
    },
  );
  await page.goto(`${server}/${text}/${query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  const real = PNG.sync.read(
    await page.screenshot({ scale: 'css', path: join(dir, `${name}-real.png`) }),
  );
  // The names, and on the Talmud the tractates' boxes, are the page's: laid over the squares.
  await page.addStyleTag({
    content: 'html,body{background:transparent!important}#canvas{visibility:hidden!important}',
  });
  const labels = PNG.sync.read(await page.screenshot({ scale: 'css', omitBackground: true }));
  const painted = PNG.sync.read(readFileSync(join(dir, `${name}.png`)));
  for (let i = 0; i < painted.data.length; i++) {
    if (i % 4 === 3) continue;
    const over = labels.data[i - (i % 4) + 3] / 255;
    painted.data[i] = Math.round(labels.data[i] * over + painted.data[i] * (1 - over));
  }
  const both = new PNG({ width: 1200, height: 1270 });
  PNG.bitblt(real, both, 0, 0, 1200, 630, 0, 0);
  PNG.bitblt(painted, both, 0, 0, 1200, 630, 0, 640);
  writeFileSync(join(dir, `${name}-both.png`), PNG.sync.write(both));
  let sum = 0,
    n = 0;
  for (let i = 0; i < real.data.length; i++)
    if (i % 4 !== 3) ((sum += Math.abs(real.data[i] - painted.data[i])), n++);
  console.log(`${name}: ${(sum / n).toFixed(2)} of 255 apart`);
  await page.close();
  return next();
}
await Promise.all([next(), next(), next()]);
await browser.close();
