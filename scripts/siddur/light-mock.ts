// Pictures of when the next verse lights up, for the design: the page plays as it is and with each
// other choice swapped into its source, and the frames become a looping GIF and a still. Needs
// ffmpeg.
// Run with a dev server up: node scripts/siddur/light-mock.ts <page url> <folder for the pictures>

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIGHT_SHARE } from '@torahmap/siddur/picture.ts';
import { chromium } from 'playwright';

const [url, out] = process.argv.slice(2);
/** From Numbers 28:10 to Malachi 3:4, Ezra 5:11, Psalm 30 and I Chronicles 16:8. */
const AT = 81;
const FRAMES = 144;
const FRAME_MS = 40;
/** The frames of the first hop in the still. */
const STILL = [7, 17, 28, 35];

const START = `const now = replacedFadeAt(position, previous, last);
const { from, to, fade: lit } = now, gone = position - from;
if (from === to) return now;`;

/** What each choice puts in `fadeAt`; null leaves the page as it is. */
const CHOICES = [
  { name: 'Over the whole hop', body: `${START} return { from, to, fade: gone };` },
  { name: 'As it lands', body: null },
  {
    // Through a picture halfway, with no current verse.
    name: 'Old verse dims at once',
    body: `${START}
      if (gone < 0.5) return { from, to: from + 0.5, fade: Math.min(1, gone / ${LIGHT_SHARE}) };
      return { from: from + 0.5, to, fade: lit };`,
  },
];

/** `source` with `from` made `to`; throws when the page's code no longer has it. */
function swap(source: string, from: string, to: string): string {
  if (!source.includes(from)) throw new Error(`The page's code has no "${from}"`);
  return source.replace(from, to);
}

const frames = mkdtempSync(join(tmpdir(), 'siddur-light-'));
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });

async function record({ name, body }: (typeof CHOICES)[number], index: number): Promise<void> {
  const page = await browser.newPage({
    viewport: { width: 800, height: 520 },
    deviceScaleFactor: 1.5,
  });
  const rewrite = (file: RegExp, change: (source: string) => string) =>
    page.route(file, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: change(await response.text()) });
    });
  if (body !== null) {
    await rewrite(
      /siddur\/src\/picture\.ts/,
      (source) =>
        swap(
          swap(source, 'export function fadeAt(', 'function replacedFadeAt('),
          'export function statesAt(',
          'function wholeStatesAt(',
        ) +
        `
export function fadeAt(position, previous, last) { ${body} }
export function statesAt(stop, stops) {
  const states = wholeStatesAt(Math.floor(stop), stops);
  if (stop % 1) states.set(stops[Math.floor(stop)].place.verses[0], 'line');
  return states;
}`,
    );
    await rewrite(/siddur\/src\/drawing\.ts/, (source) =>
      swap(source, 'stops[stop]', 'stops[Math.floor(stop)]'),
    );
  }
  page.on('pageerror', (error) => console.error(name, error.message));
  await page.clock.install();
  await page.goto(`${url}?at=${AT}`);
  await page.waitForSelector('html[data-loaded]', { state: 'attached' });
  // The choice's name, in the empty corner below the Prophets.
  await page.evaluate((words) => {
    const label = document.createElement('div');
    label.textContent = words;
    label.style.cssText =
      'position:fixed;left:16px;top:400px;font:600 22px system-ui;color:#fff;z-index:9';
    document.body.append(label);
  }, name);
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.locator('.player-play').click();
  for (let i = 0; i < FRAMES; i++) {
    await page.clock.runFor(FRAME_MS);
    const path = join(frames, `${index}-${String(i).padStart(3, '0')}.png`);
    await page.screenshot({ path, clip: { x: 0, y: 0, width: 800, height: 440 } });
  }
}
await Promise.all(CHOICES.map(record));
await browser.close();

mkdirSync(out, { recursive: true });
const ffmpeg = (filter: string, file: string, ...more: string[]) =>
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y'],
    ...CHOICES.flatMap((_, i) => ['-framerate', '25', '-i', join(frames, `${i}-%03d.png`)]),
    ...['-filter_complex', filter, ...more, join(out, file)],
  ]);
ffmpeg(
  '[0][1]hstack,scale=1500:-1,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none',
  'playing.gif',
);
const picked = STILL.map((n) => `eq(n,${n})`).join('+');
const columns = CHOICES.map(
  (_, i) => `[${i}]select='${picked}',scale=700:-1,tile=1x${STILL.length}:padding=6[c${i}]`,
);
const inputs = CHOICES.map((_, i) => `[c${i}]`).join('');
ffmpeg(`${columns.join(';')};${inputs}hstack=${CHOICES.length}`, 'one-hop.png', '-frames:v', '1');
