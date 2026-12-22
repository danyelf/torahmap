// The siddur's page, at /siddur/: the Tanakh's map with none of the app's panels.
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { MAP_BACKGROUND, pointAlong } from '@torahmap/engine';
import type { Color } from '@torahmap/utils';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { drawingOf } from '@torahmap/siddur/drawing.ts';
import { placesAhead } from '@torahmap/siddur/follow.ts';
import { LEAST_BOW, stopsOf } from '@torahmap/siddur/hops.ts';
import { smoothHops } from '@torahmap/siddur/spline.ts';
import { test } from '../browser/fakeMap.ts';
import { canvasShot, desktopOnly, drawnPixels, openMap, param } from '../browser/page.ts';
import { SIDDUR_STATES } from './app.ts';
import { testStates } from './check.ts';
import { boxes, desktopAndPhoneOnly, shown } from './page.ts';
import { outsideOf } from './geometry.ts';
import { readService, stopAt } from './siddur.ts';
import { SIDDUR_PATH } from '@torahmap/siddur/page.ts';

testStates(SIDDUR_STATES, SIDDUR_PATH);

test('opens on the whole map, from the window’s edge', async ({ page }) => {
  await openMap(page, '', SIDDUR_PATH);
  const screen = { x: 0, y: 0, ...page.viewportSize()! };
  const [canvas] = await boxes(page, '#canvas');
  expect(canvas).toMatchObject(screen);
  // Each book's name and each section's, whole, since the labels' layer clips what is past its edge.
  const names = (await shown(page, '#book-labels > *')).map((name) => name.full);
  expect(names).not.toEqual([]);
  expect(outsideOf(names, screen)).toEqual([]);
});

// On the real map, drawn in software, a hop takes several seconds.
const PLAYING = { timeout: 20_000 };

test('plays, and stops where a drag of the map finds it', async ({ page }) => {
  desktopAndPhoneOnly();
  // Any place but the last, from which playing moves on.
  await openMap(page, 'at=93', SIDDUR_PATH);
  const place = () => page.locator('#player input').inputValue();
  await page.locator('.player-play').click();
  await expect.poll(place, PLAYING).not.toBe('93');
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 60, height / 2);
  await page.mouse.up();
  // The link follows only once the service has stopped.
  await expect.poll(() => param(page, 'at'), PLAYING).not.toBe('93');
  expect(param(page, 'at')).toBe(await place());
});

test('says so, and downloads nothing, in a browser without WebGL 2', async ({ page }) => {
  desktopAndPhoneOnly();
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(SIDDUR_PATH);
  await expect(page.locator('#no-webgl')).toBeVisible();
  await expect(page.locator('#canvas')).toBeHidden();
  expect(asked.filter((path) => path.startsWith('/data/'))).toEqual([]);
});

const readData = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));

declare global {
  interface Window {
    pointerCamera?: () => { pan: number[]; zoom: number };
  }
}

/** Runs in the page: keeps the pan and zoom last given to the pointers' shader. */
function recordPointerCamera(): void {
  const proto = WebGL2RenderingContext.prototype;
  const names = new WeakMap<WebGLUniformLocation, string>();
  const values: Record<string, number[]> = {};
  const locate = proto.getUniformLocation;
  proto.getUniformLocation = function (program, name) {
    const location = locate.call(this, program, name);
    if (location) names.set(location, name);
    return location;
  };
  for (const method of ['uniform1f', 'uniform2f'] as const) {
    const set = proto[method] as (this: unknown, ...args: unknown[]) => void;
    (proto[method] as unknown) = function (this: unknown, ...args: unknown[]) {
      const name = names.get(args[0] as WebGLUniformLocation);
      // By name, the last value set: the pointers set u_pan and u_zoom after the squares do, each
      // frame, so after a frame these are the pointers'.
      if (name) values[name] = args.slice(1) as number[];
      return set.apply(this, args);
    };
  }
  window.pointerCamera = () => ({ pan: values.u_pan, zoom: values.u_zoom[0] });
}

/** The colors of `png`'s pixels within one of each of `points`, as 0 to 1. */
function colorsNear(page: Page, png: Buffer, points: { x: number; y: number }[]) {
  return page.evaluate(
    async ({ png, points }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [img.width, img.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(img, 0, 0);
      return points.map(({ x, y }) => {
        const { data } = context.getImageData(x - 1, y - 1, 3, 3);
        return Array.from({ length: 9 }, (_, i) =>
          [...data.slice(4 * i, 4 * i + 3)].map((c) => c / 255),
        );
      });
    },
    { png: png.toString('base64'), points },
  );
}

/** Whether `pixel` is `color` laid over the map's background, at a third of its strength or more. */
function isShadeOf(pixel: number[], color: Color): boolean {
  const over = color.map((c, i) => c - MAP_BACKGROUND[i]);
  const seen = pixel.map((c, i) => c - MAP_BACKGROUND[i]);
  const strength =
    seen.reduce((sum, c, i) => sum + c * over[i], 0) / over.reduce((sum, c) => sum + c * c, 0);
  const off = Math.hypot(...seen.map((c, i) => c - strength * over[i]));
  return strength > 1 / 3 && off < 0.15;
}

test.describe('on the real map', () => {
  test.use({ realMap: true });

  test('a drag pans it, the buttons zoom it, and a resize redraws it', async ({ page }) => {
    desktopAndPhoneOnly();
    await openMap(page, '', SIDDUR_PATH);
    const changed = async (act: () => Promise<void>) => {
      const before = await canvasShot(page);
      await act();
      await expect.poll(async () => (await canvasShot(page)).equals(before)).toBe(false);
    };
    const { width, height } = page.viewportSize()!;
    await changed(async () => {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.down();
      await page.mouse.move(width / 2 + 60, height / 2 + 40);
      await page.mouse.up();
    });
    await changed(() => page.locator('#zoom-in').click());
    await page.setViewportSize({ width: width - 40, height: height - 40 });
    await expect.poll(() => drawnPixels(page)).toBeGreaterThan(1000);
    const size = await page.locator('#canvas').evaluate((el: HTMLCanvasElement) => ({
      width: el.width / devicePixelRatio,
      height: el.height / devicePixelRatio,
    }));
    expect(size).toEqual({ width: width - 40, height: height - 40 });
  });

  test.describe('turned from upright to sideways', () => {
    // Yehi Chevod, whose places run from Psalms up to Exodus: sideways, they no longer fit.
    const AT = stopAt('Psalms.104.31');
    const UPRIGHT = { width: 390, height: 844 };
    const SIDEWAYS = { width: 844, height: 390 };

    /** The camera once the map has been zoomed in and the scrubber moved one stop on. */
    async function following(page: Page) {
      desktopOnly('the turn is the same on every screen');
      await page.addInitScript(recordPointerCamera);
      await page.setViewportSize(UPRIGHT);
      await openMap(page, `at=${AT}`, SIDDUR_PATH);
      for (let i = 0; i < 8; i++) await page.locator('#zoom-in').click();
      await page.locator('#player input').focus();
      await page.keyboard.press('ArrowRight');
      // The link follows only once the service and the camera have stopped.
      await expect.poll(() => param(page, 'at'), PLAYING).toBe(String(AT + 1));
      return page.evaluate(() => window.pointerCamera!());
    }

    /** The places the camera keeps in view, with room for a hop to loop out of each, past the
     *  screen above the bar. */
    async function placesOffScreen(page: Page) {
      const file = readService();
      const items = computeLayout(readData(STRUCTURE_FILE) as Parameters<typeof computeLayout>[0]);
      const ahead = new Set(placesAhead(stopsOf(file), AT + 1));
      const { pan, zoom } = await page.evaluate(() => window.pointerCamera!());
      const dpr = await page.evaluate(() => devicePixelRatio);
      const scale = zoom / dpr;
      const [bar] = await boxes(page, '#player');
      const screen = { x: 0, y: 0, width: SIDEWAYS.width, height: bar.y };
      const places = items
        .filter((item) => ahead.has(item.id))
        .map((item) => ({
          name: item.id,
          x: (item.x + pan[0]) * scale - LEAST_BOW,
          y: (item.y + pan[1]) * scale - LEAST_BOW,
          width: (item.width ?? item.size) * scale + 2 * LEAST_BOW,
          height: item.size * scale + 2 * LEAST_BOW,
        }));
      return outsideOf(places, screen);
    }

    test('untouched, the whole map is fitted again, closer in', async ({ page }) => {
      desktopOnly('the turn is the same on every screen');
      await page.addInitScript(recordPointerCamera);
      await page.setViewportSize(UPRIGHT);
      await openMap(page, '', SIDDUR_PATH);
      const upright = await page.evaluate(() => window.pointerCamera!());
      await page.setViewportSize(SIDEWAYS);
      await expect
        .poll(async () => (await page.evaluate(() => window.pointerCamera!())).zoom)
        .toBeGreaterThan(upright.zoom);
      const names = (await shown(page, '#book-labels > *')).map((name) => name.full);
      expect(outsideOf(names, { x: 0, y: 0, ...SIDEWAYS })).toEqual([]);
    });

    test('while following, the camera widens to keep the places ahead in view', async ({
      page,
    }) => {
      const before = await following(page);
      await page.setViewportSize(SIDEWAYS);
      await expect.poll(() => placesOffScreen(page), PLAYING).toEqual([]);
      const after = await page.evaluate(() => window.pointerCamera!());
      expect(after.zoom).toBeLessThan(before.zoom);
    });

    test('after a drag, the map stays as the reader left it', async ({ page }) => {
      const before = await following(page);
      await page.mouse.move(195, 300);
      await page.mouse.down();
      await page.mouse.move(200, 300);
      await page.mouse.up();
      await page.setViewportSize(SIDEWAYS);
      await expect
        .poll(() => page.locator('#canvas').evaluate((el) => el.clientWidth))
        .toBe(SIDEWAYS.width);
      await expect.poll(() => placesOffScreen(page)).not.toEqual([]);
      expect((await page.evaluate(() => window.pointerCamera!())).zoom).toBe(before.zoom);
    });
  });

  test('draws a hop where pointAlong says, a long one and one within a verse', async ({ page }) => {
    desktopOnly('on an upright phone the hop before the one within a verse covers its loop');
    await page.addInitScript(recordPointerCamera);
    const file = readService();
    const stops = stopsOf(file);
    const items = computeLayout(readData(STRUCTURE_FILE) as Parameters<typeof computeLayout>[0]);
    const { hops } = drawingOf(file, stops, items);
    const withinVerse = stops.findIndex(
      (s, i) => s.place.verses[0] === stops[i + 1]?.place.verses[0],
    );
    // From I Chronicles to Psalms, most of the width of the Writings.
    const long = stopAt('I.Chronicles.16.8');
    /** Whether the map at `at` shows hop `k`'s color where pointAlong puts it, a quarter, half
     * and three quarters of the way. */
    const shown = async (k: number, at: number) => {
      await openMap(page, `at=${at}`, SIDDUR_PATH);
      const { pan, zoom } = await page.evaluate(() => window.pointerCamera!());
      const dpr = await page.evaluate(() => devicePixelRatio);
      const hop = smoothHops(hops, zoom / dpr)[k];
      const points = [0.25, 0.5, 0.75].map((t) => {
        const { x, y } = pointAlong(hop, t, zoom / dpr);
        return { x: Math.round((x + pan[0]) * zoom), y: Math.round((y + pan[1]) * zoom) };
      });
      const near = await colorsNear(page, await canvasShot(page), points);
      return near.map((colors) => colors.some((color) => isShadeOf(color, hop.color)));
    };
    // Once made, the hop is the newest line, drawn whole.
    for (const k of [withinVerse, long]) {
      expect(await shown(k, k + 1)).toEqual([true, true, true]);
      expect(await shown(k, k)).toEqual([false, false, false]);
    }
  });
});
