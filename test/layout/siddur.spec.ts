// The siddur's page, at /siddur/: the Tanakh's map with none of the app's panels.
import { expect, type Page } from '@playwright/test';
import { MAP_BACKGROUND } from '@torahmap/engine';
import { drawingOf } from '@torahmap/siddur/drawing.ts';
import { placesAhead } from '@torahmap/siddur/follow.ts';
import { stopsOf } from '@torahmap/siddur/hops.ts';
import { LEAST_BOW, smoothHops } from '@torahmap/siddur/spline.ts';
import { test } from '../browser/fakeMap.ts';
import { canvasShot, desktopOnly, drawnPixels, openMap, param } from '../browser/page.ts';
import { drawnAlong, pointerCamera, recordPointerCamera, tanakhItems } from './lines.ts';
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
      const items = tanakhItems();
      const ahead = new Set(placesAhead(stopsOf(file), AT + 1));
      const { pan, zoom } = await pointerCamera(page);
      const [bar] = await boxes(page, '#player');
      const screen = { x: 0, y: 0, width: SIDEWAYS.width, height: bar.y };
      const places = items
        .filter((item) => ahead.has(item.id))
        .map((item) => ({
          name: item.id,
          x: (item.x + pan[0] - LEAST_BOW) * zoom,
          y: (item.y + pan[1] - LEAST_BOW) * zoom,
          width: ((item.width ?? item.size) + 2 * LEAST_BOW) * zoom,
          height: (item.size + 2 * LEAST_BOW) * zoom,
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
    const items = tanakhItems();
    // The hops need no square's own color.
    const { hops } = drawingOf(file, stops, { items, baseColor: () => MAP_BACKGROUND });
    const smooth = smoothHops(hops);
    const withinVerse = stops.findIndex(
      (s, i) => s.place.verses[0] === stops[i + 1]?.place.verses[0],
    );
    // From I Chronicles to Psalms, most of the width of the Writings.
    const long = stopAt('I.Chronicles.16.8');
    /** Whether the map at `at` shows hop `k` where pointAlong puts it, a quarter, half and three
     * quarters of the way. */
    const shown = async (k: number, at: number) => {
      await page.locator('#player input').fill(String(at));
      // The link follows only once the map has been drawn there.
      await expect.poll(() => param(page, 'at'), PLAYING).toBe(String(at));
      return drawnAlong(page, smooth[k], [0.25, 0.5, 0.75]);
    };
    await openMap(page, '', SIDDUR_PATH);
    // Once made, the hop is the newest line, drawn whole.
    for (const k of [withinVerse, long]) {
      expect(await shown(k, k + 1)).toEqual([true, true, true]);
      expect(await shown(k, k)).toEqual([false, false, false]);
    }
  });
});
