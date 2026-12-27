// Draws the second round of sketches: gap.js's column over the siddur's page. Throwaway.
// Needs ffmpeg, a dev server, and text.ts's text.json.
// Run with: node <this file> <siddur page's address> <folder of text.json> <folder for the pictures> [name]...

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lineColor } from '@torahmap/siddur/colors.ts';
import { stopsOf } from '@torahmap/siddur/hops.ts';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';
import { chromium } from 'playwright';

const [url, data, out, ...only] = process.argv.slice(2);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const file: ServiceFile = JSON.parse(
  read(`../../../public/data/${SERVICE_FILE('shabbat-morning')}`),
);
const stops = stopsOf(file);
const atVerse = (verse: string, after = 0) =>
  stops.findIndex(({ place }, i) => i >= after && place.verses[0] === verse);
const kedusha = atVerse('Isaiah.6.3');
const shema = atVerse('Deuteronomy.6.4', kedusha);
const hodu = atVerse('I.Chronicles.16.8') + 6;

interface Choice {
  /** Words before a quote, and the most of the quote. */
  lead: number;
  most: number;
  /** The text's size, as a share of the empty space's height. */
  size: number;
  width: number;
  tails: 'none' | 'faint';
  motion: 'glide' | 'rest';
  /** Ems of space where the siddur runs on, where it skips within a prayer, and at a new prayer. */
  spaces: [number, number, number];
}
const FEW: Choice = {
  lead: 0,
  most: 6,
  size: 0.21,
  width: 440,
  tails: 'none',
  motion: 'glide',
  spaces: [0, 1, 2.6],
};
const CHOICES: Record<string, Choice> = {
  few: FEW,
  faint: { ...FEW, tails: 'faint' },
  lead: { ...FEW, lead: 2, size: 0.18, width: 480 },
  single: { ...FEW, size: 0.29, width: 560, spaces: [1.6, 1.6, 3.2] },
};

const SCREEN = { width: 1440, height: 900 };
const FRAME_MS = 80;
const SECONDS = 10;
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });

async function open(choice: Choice, at: number, screen = SCREEN) {
  const page = await browser.newPage({ viewport: screen, deviceScaleFactor: 1.5 });
  page.on('pageerror', (error) => console.error(error.message));
  await page.route(/siddur\/src\/main\.ts/, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    const swap = (from: string, to: string) => {
      if (!body.includes(from)) throw new Error(`The page's code has no "${from}"`);
      body = body.replace(from, to);
    };
    const ready = 'const reducedMotion =';
    swap(ready, `window.sketchReady({ smoothPace, hopMs });\n${ready}`);
    const drawn = 'moveLabels(offset, camera.zoom);';
    swap(
      drawn,
      `${drawn}
      window.sketchDraw(position, clock.position, (book) => {
        const at = canvas.getBoundingClientRect();
        const own = map.items.filter(({ id }) => id.startsWith(book + '.'));
        const xs = own.map(({ x }) => at.left + canvas.clientWidth / 2 + (x - camera.x) * camera.zoom);
        const ys = own.map(({ y }) => at.top + canvas.clientHeight / 2 + (y - camera.y) * camera.zoom);
        return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      });`,
    );
    await route.fulfill({ response, body });
  });
  const sketch = {
    text: JSON.parse(readFileSync(join(data, 'text.json'), 'utf-8')),
    colors: stops.map(({ line }) => lineColor(file, line)),
    parts: file.parts,
    choice,
  };
  await page.addInitScript(`window.sketch = ${JSON.stringify(sketch)};
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(read('gap.css'))};
      document.head.append(style);
    });
    (() => {${read('gap.js')}})();`);
  await page.clock.install();
  await page.goto(`${url}?at=${at}`);
  await page.waitForSelector('html[data-loaded]', { state: 'attached' });
  await page.clock.runFor(500);
  return page;
}

async function still(name: string, choice: Choice, at: number, screen = SCREEN) {
  if (only.length > 0 && !only.includes(name)) return;
  const page = await open(choice, at, screen);
  console.log(`${name}: ${await page.evaluate('window.sketchSpeed')} words a second at 1×`);
  await page.screenshot({ path: join(out, `${name}.png`) });
  await page.close();
}

async function film(name: string, choice: Choice, at: number) {
  if (only.length > 0 && !only.includes(name)) return;
  const page = await open(choice, at);
  const frames = mkdtempSync(join(tmpdir(), 'siddur-gap-'));
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.locator('.player-play').click();
  for (let i = 0; i < (SECONDS * 1000) / FRAME_MS; i++) {
    await page.clock.runFor(FRAME_MS);
    await page.screenshot({ path: join(frames, `${String(i).padStart(3, '0')}.png`) });
  }
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y', '-framerate', String(1000 / FRAME_MS)],
    ...['-i', join(frames, '%03d.png'), '-filter_complex'],
    'scale=960:-1,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none',
    join(out, `${name}.gif`),
  ]);
  await page.close();
}

for (const [name, choice] of Object.entries(CHOICES)) {
  await still(`gap-${name}`, choice, shema);
  await still(`gap-${name}-hodu`, choice, hodu);
}
await still('gap-few-1920', FEW, shema, { width: 1920, height: 1080 });
await still('gap-few-1280', FEW, shema, { width: 1280, height: 720 });
await film('gap-glide-playing', CHOICES.faint, shema - 5);
await film('gap-rest-playing', { ...CHOICES.faint, motion: 'rest' }, shema - 5);
await film('gap-single-playing', { ...CHOICES.single, motion: 'rest' }, shema - 5);
await browser.close();
