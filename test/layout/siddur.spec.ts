// The siddur's page, at /siddur/: the Tanakh's map with none of the app's panels.
import { expect, type Page } from '@playwright/test';
import { MAP_BACKGROUND } from '@torahmap/engine';
import { drawingOf } from '@torahmap/siddur/drawing.ts';
import { placesAhead } from '@torahmap/siddur/follow.ts';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { LEAST_BOW, smoothHops } from '@torahmap/siddur/spline.ts';
import { test } from '../browser/fakeMap.ts';
import { REAL_MAP } from '../browser/realMap.ts';
import { canvasShot, desktopOnly, drawnPixels, onlyOn, openMap, param } from '../browser/page.ts';
import { drawnAlong, pointerCamera, recordPointerCamera, tanakhItems } from './lines.ts';
import { SIDDUR_STATES } from './app.ts';
import { testStates } from './check.ts';
import { boxes, desktopAndPhoneOnly, shown } from './page.ts';
import { outsideOf } from './geometry.ts';
import { readService, stopAt } from './siddur.ts';
import { SIDDUR_PATH } from '@torahmap/siddur/page.ts';

declare global {
  interface Window {
    /** The height of the pretended browser's bar. */
    pretendBar?: number;
    turned?: Promise<void>;
  }
}

const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };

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

test('the map’s title drops the Tanakh map’s tagline and keeps its names', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, '', SIDDUR_PATH);
  const tagline = page.locator('#map-title .title-tagline');
  await expect(tagline).toBeAttached();
  await expect(tagline).toBeHidden();
  const names = page.locator('#map-title text:not(.title-tagline)');
  await expect(names).toHaveCount(2);
  for (const name of await names.all()) await expect(name).toBeVisible();
});

test('on a desktop, the words of the place it is at stand lit in the space under Samuel', async ({
  page,
}) => {
  onlyOn(['desktop', 'laptop'], 'the column shows on a desktop alone');
  const at = stopAt('Psalms.40.12');
  await openMap(page, `at=${at}`, SIDDUR_PATH);
  await expect(page.locator('.caption-words')).toBeHidden();
  const lit = page.locator('.column-row.lit .column-quote');
  // Once it stands still, in the space between Samuel's row of books and the row below.
  const stands = async () => {
    const [words] = await boxes(page, '.column-row.lit .column-quote');
    const names = await boxes(page, '#book-labels > *');
    const below = Math.min(...names.map(({ y }) => y).filter((y) => y > words.y));
    expect(words.y + words.height).toBeLessThan(below);
    return words.y;
  };
  const first = await lit.textContent();
  const y = await stands();
  await page.locator('#player input').fill(String(at + 1));
  await expect.poll(() => param(page, 'at')).toBe(String(at + 1));
  expect(await lit.textContent()).not.toBe(first);
  expect(await stands()).toBeCloseTo(y, 0);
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

test('the verse named opens on the Tanakh map, and the service waits there', async ({ page }) => {
  desktopAndPhoneOnly();
  const at = stopAt('Psalms.40.12');
  await openMap(page, `at=${at}`, SIDDUR_PATH);
  await page.locator('.player-play').click();
  await expect.poll(() => page.locator('#player input').inputValue(), PLAYING).not.toBe(`${at}`);
  const [opened] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('.caption-verse .text-link').click(),
  ]);
  await opened.locator('#popup.visible').waitFor();
  const verse = param(opened, 'verse')!;
  expect(param(opened, 'overlay')).toBe('liturgy');
  await opened.close();
  await expect.poll(() => param(page, 'at'), PLAYING).not.toBe(`${at}`);
  const { place } = stopsOf(readService())[Number(param(page, 'at'))];
  expect(place.verses[0]).toBe(verse);
});

test('the Tanakh map opens where this one stood, with no panel', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, `at=${stopAt('Psalms.40.12')}`, SIDDUR_PATH);
  await page.locator('#zoom-in').click();
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 70, height / 2 + 30);
  await page.mouse.up();
  // The names stand by their books, so they show where each page has the map.
  const names = async (on: Page) =>
    (await shown(on, '#book-labels > *')).map(({ full }) => [full.x, full.y]);
  const before = await names(page);
  const [opened] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('.caption-verse .text-link').click(),
  ]);
  await opened.locator('#popup.visible').waitFor();
  await expect(opened.locator('#panel')).toBeHidden();
  const after = await names(opened);
  expect(before).not.toEqual([]);
  expect(after).toHaveLength(before.length);
  const moved = after.map(([x, y], i) => Math.hypot(x - before[i][0], y - before[i][1]));
  expect(Math.max(...moved)).toBeLessThan(1);
});

test('a verse goes from the Tanakh map to the animation, to the liturgy map and back', async ({
  page,
}) => {
  desktopAndPhoneOnly();
  await openMap(page, 'overlay=liturgy&verse=Psalms.84.5&zoom=2.5');
  const follow = async (from: Page, link: string) => {
    const [opened] = await Promise.all([
      from.context().waitForEvent('page'),
      from.locator(link).click(),
    ]);
    return opened;
  };
  await page.locator('#popup .overlay-info a[aria-haspopup]').click();
  const siddur = await follow(page, '.popover-choice[href*="/siddur/"]');
  await expect(page.locator('.popover')).toHaveCount(0);
  await expect(siddur.locator('.caption-verse')).toContainText('Psalms 84:5');
  await expect(siddur.locator('.player-play')).toHaveAttribute('aria-label', 'Play');

  const liturgy = await follow(siddur, '.caption-siddur');
  await expect(liturgy.locator('#popup.pinned .ref-detail')).toContainText('Psalms 84:5');
  const back = await follow(liturgy, '#popup .overlay-info a');
  await expect(back.locator('.caption-verse')).toContainText('Psalms 84:5');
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

test.describe('on a phone held sideways, under the browser’s bar', () => {
  const HINT = '.browser-bar-hint';

  /** Opens the page with a pretended bar, since an emulated phone has none: the window says it is
   *  `bar` pixels shorter than it is, until the page is scrolled. */
  async function openUnderBar(page: Page, bar = 50) {
    onlyOn(['phone'], 'only a phone held sideways has the layer');
    await page.setViewportSize(SIDEWAYS);
    await page.addInitScript((height) => {
      const real = Object.getOwnPropertyDescriptor(window, 'innerHeight')!.get!;
      window.pretendBar = height;
      Object.defineProperty(window, 'innerHeight', {
        get: () => real.call(window) - window.pretendBar!,
      });
      window.addEventListener('scroll', () => {
        if (window.scrollY > 30) window.pretendBar = 0;
      });
    }, bar);
    await openMap(page, 'at=93', SIDDUR_PATH);
  }

  async function barReturns(page: Page) {
    await page.evaluate(() => {
      window.pretendBar = 50;
      window.dispatchEvent(new Event('resize'));
    });
  }

  /** Turns the phone, and waits for the page to hear of it. */
  async function turn(page: Page, size: { width: number; height: number }) {
    await page.evaluate(() => {
      window.turned = new Promise((heard) =>
        window.addEventListener('resize', () => heard(), { once: true }),
      );
    });
    await page.setViewportSize(size);
    await page.evaluate(() => window.turned);
  }

  /** Drags a finger 120px up from the middle of the map, and waits for the page to be still. */
  async function swipeUp(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === undefined ? [] : [{ x: SIDEWAYS.width / 2, y }],
      });
    await touch('touchStart', 200);
    for (let y = 190; y >= 80; y -= 10) await touch('touchMove', y);
    await touch('touchEnd');
    await page.evaluate(async () => {
      let at = NaN;
      for (let still = 0; still < 10; still++) {
        if (window.scrollY !== at) still = 0;
        at = window.scrollY;
        await new Promise(requestAnimationFrame);
      }
    });
  }

  const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

  test('a swipe on the layer scrolls the page, and then the map has its drags', async ({
    page,
  }) => {
    await openUnderBar(page);
    await expect(page.locator(HINT)).toBeVisible();
    await swipeUp(page);
    await expect(page.locator(HINT)).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await swipeUp(page);
    expect(await scrolled(page)).toBe(0);
  });

  test('the layer returns with the bar, with room for another swipe', async ({ page }) => {
    await openUnderBar(page);
    await swipeUp(page);
    await expect(page.locator(HINT)).toBeHidden();
    await barReturns(page);
    await expect(page.locator(HINT)).toBeVisible();
    await expect.poll(() => scrolled(page)).toBe(0);
  });

  test('a tap puts the layer away until the phone is turned', async ({ page }) => {
    await openUnderBar(page);
    await page.locator(HINT).tap();
    await expect(page.locator(HINT)).toBeHidden();
    await barReturns(page);
    await expect(page.locator(HINT)).toBeHidden();
    await turn(page, UPRIGHT);
    await expect(page.locator('.landscape-hint')).toBeVisible();
    await turn(page, SIDEWAYS);
    await expect(page.locator(HINT)).toBeVisible();
  });

  test('the player and the zoom buttons stay in use beside it', async ({ page }) => {
    await openUnderBar(page);
    await page.locator('#zoom-in').tap();
    await page.locator('.player-speed').tap();
    await expect(page.locator(HINT)).toBeVisible();
  });

  test('there is no layer without a bar', async ({ page }) => {
    await openUnderBar(page, 0);
    await expect(page.locator(HINT)).toBeHidden();
  });

  test('there is no layer on a phone held upright', async ({ page }) => {
    await openUnderBar(page);
    await turn(page, UPRIGHT);
    await expect(page.locator(HINT)).toBeHidden();
  });
});

test.describe('on the real map', { tag: REAL_MAP }, () => {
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
