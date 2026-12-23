// The Talmud page, at /talmud/: it draws, its labels sit over the map, and a pinned segment
// shows its text.
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { desktopOnly, onlyOn, openMap, viaMenu } from '../browser/page.ts';
import {
  attachScreenshot,
  boxes,
  closeFromLegend,
  desktopAndPhoneOnly,
  desktopTabletAndPhoneOnly,
  shown,
} from './page.ts';
import { TALMUD_STATES } from './app.ts';
import { testPanelsOpen, testStates } from './check.ts';
import { apart, outsideOf, type Box } from './geometry.ts';
import { TALMUD_PATH as TALMUD } from '@torahmap/talmud/page.ts';
import { computeTalmudLayout } from '@torahmap/talmud/layout.ts';
import { SQUARE_GAP } from '@torahmap/engine';

const laid = computeTalmudLayout(
  JSON.parse(
    readFileSync(new URL('../../public/data/talmud/structure.json', import.meta.url), 'utf8'),
  ),
);

/** Whole boxes, so what is off screen is checked too. */
const full = async (page: Page, selector: string) =>
  (await shown(page, selector)).map((s) => s.full).filter((b) => b.width > 0);

/** Each of `labels` that is not inside exactly one tractate's cover. */
async function outsideOneCover(page: Page, labels: Box[]): Promise<string[]> {
  const covers = await full(page, '#talmud-books > *');
  return labels
    .filter((l) => covers.filter((c) => outsideOf([l], c).length === 0).length !== 1)
    .map((l) => `${l.name} at ${l.x},${l.y}`);
}

/** Berakhot's top-right corner, in map units. */
const berakhotCorner = { x: laid.tractateBlocks[0].maxX, y: laid.tractateBlocks[0].minY };

/** Moves the map to `link` as Back to it does, without loading the page again. */
async function backTo(page: Page, link: string): Promise<void> {
  await page.evaluate((link) => {
    history.pushState(null, '', `?${link}`);
    dispatchEvent(new PopStateEvent('popstate'));
  }, link);
  // The labels fade in or out as the zoom changes.
  await page.waitForFunction(() => document.getAnimations().length === 0);
}

/**
 * The squares on screen, from the layout, placed by the first tractate's cover, whose box
 * the layout also gives.
 */
async function squaresOnScreen(page: Page): Promise<Box[]> {
  const cover = (await full(page, '#talmud-books > *'))[0];
  const view = (await boxes(page, '#canvas'))[0];
  const world = laid.tractateBlocks[0].cover;
  const zoom = cover.width / (world.maxX - world.minX);
  const squares: Box[] = laid.items.map((s) => ({
    name: s.id,
    x: cover.x + (s.x - world.minX) * zoom,
    y: cover.y + (s.y - world.minY) * zoom,
    width: (s.size - SQUARE_GAP) * zoom,
    height: (s.size - SQUARE_GAP) * zoom,
  }));
  return squares.filter((b) => outsideOf([b], view).length === 0);
}

testStates(TALMUD_STATES, TALMUD);
testPanelsOpen(TALMUD);

test('the Talmud map draws, and names its tractates only once they are big enough to read', async ({
  page,
}) => {
  await openMap(page, '', TALMUD);
  expect(await shown(page, '#book-labels .book-label')).not.toEqual([]);
  expect(await boxes(page, '#book-labels .book-label')).toEqual([]);
});

test("each tractate's name sits inside its book, clear of the perek names", async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, '', TALMUD);
  // Berakhot's top-right corner, near the canvas's top-right.
  const corner = berakhotCorner;
  const [view] = await boxes(page, '#canvas');
  for (const zoom of [0.4, 1, 2]) {
    const x = Math.round(corner.x - (view.width / 2 - 100) / zoom);
    const y = Math.round(corner.y + (view.height / 2 - 100) / zoom);
    await backTo(page, `zoom=${zoom}&x=${x}&y=${y}`);

    const at = `at zoom ${zoom}`;
    const names = await full(page, '#book-labels .book-label');
    expect.soft(names, at).not.toEqual([]);
    expect.soft(await outsideOneCover(page, names), at).toEqual([]);
    expect.soft(apart(names, await full(page, '#talmud-perek-labels > *')), at).toEqual([]);
  }
});

test('the dapim are numbered only if the perakim are named, inside their books', async ({
  page,
}) => {
  desktopAndPhoneOnly();
  const link = 'at=Berakhot.2a.1';
  await openMap(page, link, TALMUD);
  for (const [zoom, labeled] of [
    [0.6, false],
    [0.7, true],
    [0.8, true],
    [2, true],
  ] as const) {
    await backTo(page, `${link}&zoom=${zoom}`);
    const at = `at zoom ${zoom}`;
    const numbered = (await boxes(page, '#talmud-daf-labels .row-number')).length > 0;
    expect.soft(numbered, at).toBe(labeled);
    const named = (await boxes(page, '#talmud-perek-labels > *')).length > 0;
    expect.soft(named, at).toBe(labeled);
    if (!labeled) continue;
    const dapim = await full(page, '#talmud-daf-labels .row-number');
    expect.soft(await outsideOneCover(page, dapim), at).toEqual([]);
  }
});

test('no daf number touches a square', async ({ page }) => {
  desktopAndPhoneOnly();
  // Shabbat wraps into several columns, each numbered beside the next.
  const link = 'at=Shabbat.2a.1';
  await openMap(page, link, TALMUD);
  for (const zoom of [0.7, 1, 1.5]) {
    await backTo(page, `${link}&zoom=${zoom}`);
    const at = `at zoom ${zoom}`;
    const dapim = await boxes(page, '#talmud-daf-labels .row-number');
    expect.soft(dapim, at).not.toEqual([]);
    expect.soft(apart(dapim, await squaresOnScreen(page)), at).toEqual([]);
  }
});

test('the Talmud opens with every seder’s label on the map', async ({ page }) => {
  await openMap(page, '', TALMUD);
  const map = (await boxes(page, '#canvas'))[0];
  const sedarim = await shown(page, '#book-labels [data-section]');
  expect(sedarim).not.toEqual([]);
  expect(
    outsideOf(
      sedarim.map((s) => s.full),
      map,
    ),
  ).toEqual([]);
});

test("a pinned segment's popup shows its text", async ({ page }) => {
  desktopAndPhoneOnly();
  const errors = await openMap(page, 'at=Berakhot.2a.1', TALMUD);
  await expect(page.locator('#popup.visible .ref-text')).toHaveText('Berakhot 2a:1');
  await expect(page.locator('#popup .popup-hebrew')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test("the Talmud's language choice hides the other language in the popup", async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, 'at=Berakhot.2a.1', TALMUD);
  await viaMenu(page, 'about');
  const hebrew = page.locator('#popup .popup-hebrew');
  const english = page.locator('#popup .popup-english');
  const choose = (choice: string) =>
    page.locator(`#language-choice [data-languages="${choice}"]`).click();
  await choose('he');
  await expect(hebrew).toBeVisible();
  await expect(english).toBeHidden();
  await choose('en');
  await expect(hebrew).toBeHidden();
  await expect(english).toBeVisible();
});

test('a link to a segment that does not exist pins nothing', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, 'at=Berakhot.999a.1', TALMUD);
  await expect(page.locator('#talmud-labels')).toHaveCount(1);
  await expect(page.locator('#popup.visible')).toHaveCount(0);
});

test('a Talmud search lists the segments it finds, each quoted with its match marked', async ({
  page,
}, info) => {
  desktopAndPhoneOnly();
  const errors = await openMap(page, `search=${encodeURIComponent('רבי יוחנן')}`, TALMUD);
  await viaMenu(page, 'search');
  await expect(page.locator('.search-result .snippet mark').first()).toBeVisible();
  await attachScreenshot(page, info);
  expect(errors).toEqual([]);
});

test('a Talmud search result, clicked, pins its segment', async ({ page }) => {
  desktopTabletAndPhoneOnly();
  await openMap(page, `search=${encodeURIComponent('קל וחומר')}`, TALMUD);
  await viaMenu(page, 'search');
  const first = page.locator('.search-result').first();
  const ref = (await first.locator('.ref').textContent())!.trim();
  await first.click();
  await expect(page.locator('#popup.visible .ref-text')).toHaveText(ref);
});

test('an English Talmud search lists what it finds, and marks the popup’s English only in bold', async ({
  page,
}, info) => {
  desktopAndPhoneOnly();
  // Berakhot 2a:1 says Shema in its bold translation and in the explanation around it.
  const errors = await openMap(page, 'search=shema&at=Berakhot.2a.1', TALMUD);
  await viaMenu(page, 'search');
  await expect(page.locator('.search-result .snippet mark').first()).toBeVisible();
  const marks = page.locator('#popup .popup-english mark');
  await expect(marks.first()).toBeVisible();
  const outsideBold = await marks.evaluateAll((all) =>
    all.filter((mark) =>
      [...mark.childNodes].some((node) => node.nodeType !== 1 || (node as Element).tagName !== 'B'),
    ),
  );
  expect(outsideBold).toHaveLength(0);
  await marks.first().scrollIntoViewIfNeeded();
  await attachScreenshot(page, info);
  expect(errors).toEqual([]);
});

test("the Talmud's search card's × clears the search, and Back brings it back", async ({
  page,
}) => {
  desktopTabletAndPhoneOnly();
  await openMap(page, `search=${encodeURIComponent('משנה')}`, TALMUD);
  await closeFromLegend(page, 'search');
});

test('a long list of passages scrolls on its own and leaves the color key in view', async ({
  page,
}) => {
  desktopOnly('a phone sheet is half the screen, too short to hold both');
  await openMap(
    page,
    'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
    TALMUD,
  );
  await viaMenu(page, 'overlay');
  const [panel] = await full(page, '#panel-body');
  const [key] = await full(page, '#overlay-legend');
  expect(key.y + key.height).toBeLessThanOrEqual(panel.y + panel.height);
  const scrolls = await page.evaluate(() => {
    const own = (selector: string) => {
      const el = document.querySelector(selector)!;
      return el.scrollHeight > el.clientHeight + 1;
    };
    return { list: own('#overlay-panel .results-fill'), panel: own('#panel-body') };
  });
  expect(scrolls).toEqual({ list: true, panel: false });
});

test("the overlay's description gives way to the list once a rabbi is picked", async ({ page }) => {
  await openMap(page, 'overlay=rabbis', TALMUD);
  await viaMenu(page, 'overlay');
  const description = page.locator('#overlay-description');
  await expect(description).toBeVisible();
  await page.locator('.pick-quick .pick-chip').first().click();
  await expect(page.locator('#overlay-panel .results-fill')).toBeVisible();
  await expect(description).toBeHidden();
});

test('a long list of rabbi matches stays inside the sheet and scrolls', async ({ page }) => {
  onlyOn(['phone'], 'the sheet is only this short on a phone');
  await openMap(page, 'overlay=rabbis', TALMUD);
  await viaMenu(page, 'overlay');
  await page.locator('.pick-input').fill('רב');
  await expect(page.locator('.pick-suggestions .pick-row').nth(5)).toBeVisible();
  const [body] = await full(page, '#panel-body');
  const [list] = await full(page, '.pick-suggestions');
  expect(list.y + list.height).toBeLessThanOrEqual(body.y + body.height);
  expect(
    await page.locator('.pick-suggestions').evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBe(true);
  await attachScreenshot(page, test.info());
});

test('a single letter in the finder lists nothing', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, 'overlay=rabbis', TALMUD);
  await viaMenu(page, 'overlay');
  await page.locator('.pick-input').fill('ר');
  await expect(page.locator('.pick-suggestions')).toHaveCount(0);
  await page.locator('.pick-input').fill('רב');
  await expect(page.locator('.pick-suggestions')).toHaveCount(1);
});
