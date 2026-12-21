// The siddur's page, at /siddur/: the Tanakh's map with none of the app's panels.
import { expect } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { canvasShot, drawnPixels, openMap, param } from '../browser/page.ts';
import { SIDDUR_STATES } from './app.ts';
import { testStates } from './check.ts';
import { boxes, desktopAndPhoneOnly, shown } from './page.ts';
import { outsideOf } from './geometry.ts';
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
  await page.locator('#player button').click();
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
});
