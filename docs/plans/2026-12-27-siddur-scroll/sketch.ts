// Draws the sketches: the siddur's page as it is, with column.js's column laid over it. Throwaway.
// Needs ffmpeg, a dev server, and text.ts's text.json.
// Run with: node <this file> <siddur page's address> <folder of text.json> <folder for the pictures> [name]...

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lineColor } from '@torahmap/siddur/colors.ts';
import { stopsOf } from '@torahmap/siddur/hops.ts';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';
import { chromium, type Page } from 'playwright';

const [url, data, out, ...only] = process.argv.slice(2);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const file: ServiceFile = JSON.parse(
  read(`../../../public/data/${SERVICE_FILE('shabbat-morning')}`),
);
const stops = stopsOf(file);
const atVerse = (verse: string, after = 0) =>
  stops.findIndex(({ place }, i) => i >= after && place.verses[0] === verse);
const shema = atVerse('Deuteronomy.6.4', atVerse('Isaiah.6.3'));

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 844, height: 390 };
type Choice = { amount: 'all' | 'passages' | 'short' | 'row'; place: string };
interface Picture {
  name: string;
  at: number;
  screen: typeof DESKTOP;
  choice: Choice | null;
  /** Seconds to play, for a GIF. */
  play?: number;
}
const middle = (amount: Choice['amount']): Choice => ({ amount, place: 'middle' });
const BESIDE: Choice = { amount: 'short', place: 'beside' };
const PICTURES: Picture[] = [
  { name: 'today', at: shema, screen: DESKTOP, choice: null },
  ...(['all', 'passages', 'short', 'row'] as const).map((amount): Picture => ({
    name: amount,
    at: shema,
    screen: DESKTOP,
    choice: middle(amount),
  })),
  ...['middle', 'side', 'beside'].flatMap((place): Picture[] =>
    [DESKTOP, PHONE].map((screen) => ({
      name: `${place}-${screen === PHONE ? 'phone' : 'desktop'}`,
      at: shema,
      screen,
      choice: { amount: 'short', place },
    })),
  ),
  { name: 'all-play', at: shema - 6, screen: DESKTOP, choice: middle('all'), play: 9 },
  { name: 'middle-play', at: shema - 6, screen: DESKTOP, choice: middle('short'), play: 9 },
  { name: 'beside-play', at: shema - 6, screen: DESKTOP, choice: BESIDE, play: 9 },
  { name: 'beside-phone-play', at: shema - 6, screen: PHONE, choice: BESIDE, play: 9 },
  { name: 'first', at: 0, screen: DESKTOP, choice: BESIDE },
  { name: 'hodu', at: atVerse('I.Chronicles.16.8') + 6, screen: DESKTOP, choice: BESIDE },
  { name: 'last', at: stops.length - 1, screen: DESKTOP, choice: BESIDE },
];

/** `source` with `from` made `to`; throws when the page's code no longer has it. */
function swap(source: string, from: string, to: string): string {
  if (!source.includes(from)) throw new Error(`The page's code has no "${from}"`);
  return source.replace(from, to);
}

const FRAME_MS = 80;
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });

async function open({ at, screen, choice }: Picture): Promise<Page> {
  const page = await browser.newPage({ viewport: screen, deviceScaleFactor: 1.5 });
  page.on('pageerror', (error) => console.error(error.message));
  if (choice) {
    await page.route(/siddur\/src\/main\.ts/, async (route) => {
      const response = await route.fetch();
      const ready = 'const reducedMotion =';
      const drawn = 'moveLabels(offset, camera.zoom);';
      const body = swap(
        swap(await response.text(), ready, `window.sketchReady({ smoothPace, hopMs });\n${ready}`),
        drawn,
        `${drawn}\nwindow.sketchDraw(clock.position, stops.map(({ place }) =>
          canvas.getBoundingClientRect().left + canvas.clientWidth / 2 +
          (itemOf.get(place.verses[0]).x - camera.x) * camera.zoom));`,
      );
      await route.fulfill({ response, body });
    });
    const sketch = {
      text: JSON.parse(readFileSync(join(data, 'text.json'), 'utf-8')),
      colors: stops.map(({ line }) => lineColor(file, line)),
      parts: file.parts,
      choice,
    };
    const style = `document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(read('column.css'))};
      document.head.append(style);
    });`;
    await page.addInitScript(
      `window.sketch = ${JSON.stringify(sketch)};\n${style}\n(() => {${read('column.js')}})();`,
    );
  }
  await page.clock.install();
  await page.goto(`${url}?at=${at}`);
  await page.waitForSelector('html[data-loaded]', { state: 'attached' });
  await page.clock.runFor(500);
  return page;
}

for (const picture of PICTURES) {
  const { name, play } = picture;
  if (only.length > 0 && !only.includes(name)) continue;
  const page = await open(picture);
  if (picture.choice) {
    const [words, ...speeds] = (await page.evaluate('window.sketchSpeed')) as number[];
    const hidden = Math.round(100 * ((await page.evaluate('window.sketchHidden')) as number));
    console.log(
      `${name}: ${words} words a second at 1×; px a second, median, 90th, most: ${speeds}; ` +
        `${hidden}% of the stops behind the column`,
    );
  }
  if (!play) await page.screenshot({ path: join(out, `${name}.png`) });
  else {
    const frames = mkdtempSync(join(tmpdir(), 'siddur-scroll-'));
    await page.clock.pauseAt(Date.now() + 60_000);
    await page.locator('.player-play').click();
    for (let i = 0; i < (play * 1000) / FRAME_MS; i++) {
      await page.clock.runFor(FRAME_MS);
      await page.screenshot({ path: join(frames, `${String(i).padStart(3, '0')}.png`) });
    }
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-framerate', String(1000 / FRAME_MS)],
      ...['-i', join(frames, '%03d.png'), '-filter_complex'],
      'scale=800:-1,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none',
      join(out, `${name}.gif`),
    ]);
  }
  await page.close();
}
await browser.close();
