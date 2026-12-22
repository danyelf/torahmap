import { expect } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { ABRAHAM, CHROME, STATES } from './app.ts';
import { measureLayout, testPanelsOpen, testStates } from './check.ts';
import { NO_OVERLAY } from '@torahmap/kit/contracts/overlay.ts';
import { squareCenter, type Pointer } from '@torahmap/engine';
import { COMMENTATOR_COLORS } from '@torahmap/tanakh/overlays/references/colors.ts';
import { drawnAlong, recordPointerCamera, tanakhItems } from './lines.ts';
import { GO_TO_BOX_ID } from '../../packages/shell/src/goToBox.ts';
import {
  canvasShot,
  desktopOnly,
  DRAWN_FLOOR,
  drawnPixels,
  allLoaded,
  openFirstTerm,
  openMap,
  viaMenu,
} from '../browser/page.ts';
import {
  asReturningReader,
  boxes,
  closeFromLegend,
  desktopAndPhoneOnly,
  desktopTabletAndPhoneOnly,
  faintShare,
  canvasArea,
  hoverIn,
  mapPart,
  longestDrawnRun,
  stepShare,
} from './page.ts';

test('measuring finds the panel and its controls', async ({ page }) => {
  desktopAndPhoneOnly();
  // The story has a panel on every screen; a phone exploring with nothing open has none.
  await openMap(page, 'story=tour&stop=intro');
  expect(await boxes(page, CHROME.panel)).not.toEqual([]);
  expect(await boxes(page, CHROME.interactive)).not.toEqual([]);
});

test('the rules report a layout broken on purpose', async ({ page }) => {
  desktopOnly('one screen proves the rules can fail');
  const state = STATES.find((s) => s.name === 'explore-verse-pinned')!;
  await openMap(page, state.link);
  await page.addStyleTag({
    content:
      '#panel { left: -100px !important; } #canvas { left: 0 !important; } ' +
      '#zoom-controls { left: 100px !important; right: auto !important; }',
  });
  await page.locator('#map-legend').evaluate((el) => el.remove());
  const measured = await measureLayout(page, CHROME, state.shown);
  expect(measured['chrome-in-viewport']).toContain('#panel crosses the left edge');
  expect(measured['chrome-apart']).toContainEqual(
    expect.stringMatching(/^#panel overlaps #zoom-controls by/),
  );
  expect(measured['map-clear-of-panel']).toContainEqual(
    expect.stringMatching(/^#canvas overlaps #panel by/),
  );
  expect(measured['expected-shown']).toEqual(['#map-legend matches nothing']);
});

testStates(STATES);
testPanelsOpen();

test("a returning reader's Search button opens search, ready to type", async ({ page }) => {
  await asReturningReader(page);
  await openMap(page, '');
  await page.locator('[data-start="search"]').click();
  await expect(page.locator('#search-input')).toBeFocused();
});

const GO_TO_BOX = `#${GO_TO_BOX_ID}`;

test('the main modifier with F and K opens Search and Go to, boxes ready to type', async ({
  page,
}) => {
  desktopOnly('a key press needs a keyboard');
  await openMap(page, '');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.locator(GO_TO_BOX)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+f');
  await expect(page.locator('#search-input')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.locator(GO_TO_BOX)).toBeFocused();
});

test('the main modifier with G steps through the search hits, and Shift goes back', async ({
  page,
}) => {
  desktopOnly('a key press needs a keyboard');
  await openMap(page, `search=${ABRAHAM}`);
  await allLoaded(page);
  const pinned = () => new URL(page.url()).searchParams.get('verse');
  await page.keyboard.press('ControlOrMeta+g');
  await expect.poll(pinned).not.toBeNull();
  const first = pinned();
  await page.keyboard.press('ControlOrMeta+g');
  await expect.poll(pinned).not.toBe(first);
  await page.keyboard.press('ControlOrMeta+Shift+g');
  await expect.poll(pinned).toBe(first);
});

test("the menu shows Search's shortcut where there is a keyboard, and not on a touch screen", async ({
  page,
}) => {
  await openMap(page, '');
  await page.locator('#menu-toggle').click();
  const hint = page.locator('.menu-item[data-action="search"] .menu-shortcut');
  if (test.info().project.use.hasTouch) await expect(hint).toBeHidden();
  else await expect(hint).toBeVisible();
});

test('choosing None offers the places to start, and an overlay takes them away', async ({
  page,
}) => {
  desktopAndPhoneOnly();
  await openMap(page, 'overlay=references');
  await viaMenu(page, 'overlay');
  const start = page.locator('[data-start="search"]');
  await expect(start).toHaveCount(0);
  await page.locator('#overlay-select').selectOption(NO_OVERLAY);
  await expect(start).toBeVisible();
  await page.locator('#overlay-select').selectOption('haftarah');
  await expect(start).toHaveCount(0);
});

test("the haftarah legend's key shows only in the desktop layout", async ({ page }) => {
  const state = STATES.find((s) => s.name === 'explore-haftarah')!;
  await openMap(page, state.link);
  await state.then?.(page);
  // Which layout the page is in, as packages/shell/src/styles/phone.css decides it.
  const desktop = await page.evaluate(
    () =>
      getComputedStyle(document.documentElement).getPropertyValue('--layout').trim() !== 'phone',
  );
  await expect(page.locator('.haftarah-key')).toBeVisible({ visible: desktop });
});

test('each language choice hides the other language in the popup', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, 'overlay=references&verse=Genesis.12.1');
  await viaMenu(page, 'about');
  const hebrew = page.locator('#popup .popup-hebrew');
  const english = page.locator('#popup .popup-english');
  const titleHebrew = page.locator('#map-title .title-he');
  const choose = (choice: string) =>
    page.locator(`#language-choice [data-languages="${choice}"]`).click();
  await choose('he');
  await expect(hebrew).toBeVisible();
  await expect(english).toBeHidden();
  await choose('en');
  await expect(hebrew).toBeHidden();
  await expect(titleHebrew).toBeHidden();
  await expect(english).toBeVisible();
  await choose('both');
  await expect(hebrew).toBeVisible();
  await expect(titleHebrew).toBeVisible();
  await expect(english).toBeVisible();
});

test('the title face loads', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, 'story=tour&stop=intro');
  // document.fonts.check() is true for a face that was never declared; load() is not.
  const faces = await page.evaluate(
    async () => (await document.fonts.load('700 32px "David Libre"')).length,
  );
  expect(faces, 'David Libre comes from Google Fonts, so this needs the network').toBeGreaterThan(
    0,
  );
});

// What the map draws, on the real map.
test.describe('the drawn map', () => {
  test.use({ realMap: true });

  test('the render check sees a map that drew nothing', async ({ page }) => {
    // No draw call runs; the clear still does.
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        if (/^draw(Arrays|Elements|RangeElements)/.test(name)) proto[name] = () => {};
      }
    });
    await page.goto('/?overlay=references');
    await allLoaded(page);
    expect(await drawnPixels(page)).toBeLessThan(DRAWN_FLOOR);
  });

  test('draws a bowed line where pointAlong says', async ({ page }) => {
    desktopOnly('one screen, at one pixel to the pixel');
    await page.addInitScript(recordPointerCamera);
    // Ibn Ezra cites Numbers 7:88 only in his comment on 7:53: one line, bowed to the right going
    // from the cited verse to the comment.
    await openMap(page, 'overlay=references&category=Ibn%20Ezra&zoom=1&verse=Numbers.7.88');
    const centers = new Map(tanakhItems().map((item) => [item.id, squareCenter(item)]));
    const line: Pointer = {
      from: centers.get('Numbers.7.88')!,
      to: centers.get('Numbers.7.53')!,
      color: COMMENTATOR_COLORS['Ibn Ezra'].cites,
      bow: -1,
    };
    await expect.poll(() => drawnAlong(page, line, [0.25, 0.5, 0.75])).toEqual([true, true, true]);
    // Bowed the other way, it would pass somewhere else.
    expect(await drawnAlong(page, { ...line, bow: 1 }, [0.5])).toEqual([false]);
  });

  test('zoomed far out, a line of verses draws as one unbroken bar', async ({ page }) => {
    desktopOnly('one screen, at one pixel to the pixel');
    // Squares 1.2 pixels wide, with 0.6 between them unless they are widened.
    await openMap(page, 'zoom=0.3');
    expect(await longestDrawnRun(page, await canvasShot(page))).toBeGreaterThan(40);
  });

  test('zoomed far out, bars keep their vertical jitter', async ({ page }) => {
    desktopOnly('one screen, at one pixel to the pixel');
    // Measured 0.087 with the jitter and 0 without it.
    await openMap(page, 'zoom=0.3');
    expect(await stepShare(page, await canvasShot(page))).toBeGreaterThan(0.04);
  });

  test('zoomed far out, a search hit glows, fading out from a solid core', async ({ page }) => {
    desktopOnly('one screen, at one pixel to the pixel');
    // Measured 0.44 with the glow and 0.08 with solid squares.
    await openMap(page, `search=${encodeURIComponent('אליהו')}&zoom=0.1`);
    expect(await faintShare(page, await canvasShot(page))).toBeGreaterThan(0.25);
  });
});

test("the search card's × clears the search, and Back brings it back", async ({ page }) => {
  desktopTabletAndPhoneOnly();
  await openMap(page, `search=${ABRAHAM}&overlay=haftarah`);
  await closeFromLegend(page, 'search');
  await expect(page.locator('.map-legend-row[data-panel="overlay"]')).toBeVisible();
});

test('Back that only pins a verse again leaves the tool panels as they were', async ({ page }) => {
  desktopOnly('Escape unpins from a keyboard');
  await openMap(page, `search=${ABRAHAM}&overlay=haftarah&verse=Genesis.22.1`);
  const controls = ['#search-controls', '#overlay-controls'];
  // A mark on a control outlives a redraw into the panel, but not the panel built afresh.
  const marked = () =>
    page.evaluate(
      (ids) => ids.map((id) => document.querySelector<HTMLElement>(`${id} > *`)?.dataset.kept),
      controls,
    );
  await page.evaluate((ids) => {
    for (const id of ids) document.querySelector<HTMLElement>(`${id} > *`)!.dataset.kept = 'yes';
  }, controls);
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).toBeNull();
  await page.goBack();
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).toBe('Genesis.22.1');
  expect(await marked()).toEqual(['yes', 'yes']);
});

test('unpinning a verse under the pointer leaves it in the popup, as a hover', async ({ page }) => {
  desktopOnly('Escape unpins from a keyboard, and a mouse hovers');
  await openMap(page, 'verse=Genesis.22.1&zoom=1.4');
  // The pinned verse is centered, so the pointer rests on it.
  const canvas = (await page.locator('#canvas').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  const ref = page.locator('#popup .ref-text');
  const pinned = await ref.textContent();
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).toBeNull();
  await expect(page.locator('#popup')).toHaveClass(/\bvisible\b/);
  await expect(page.locator('#popup')).not.toHaveClass(/\bpinned\b/);
  await expect(ref).toHaveText(pinned!);
});

test('an arrow key takes the lines along with the pin, though the pointer rests on the verse left', async ({
  page,
}) => {
  desktopOnly('a keyboard and a mouse');
  const link = (verse: string) => `overlay=references&category=Radak&zoom=4.95&verse=${verse}`;
  const lines = page.locator('#overlay-focus');
  await openMap(page, link('Genesis.27.27'));
  await expect(lines).not.toBeEmpty();
  const next = (await lines.textContent())!;

  await openMap(page, link('Genesis.27.28'));
  // The pinned verse is centered, so the pointer rests on it.
  const canvas = (await page.locator('#canvas').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await expect(lines).not.toBeEmpty();
  expect(await lines.textContent()).not.toBe(next);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).toBe('Genesis.27.27');
  await expect(lines).toHaveText(next);
});

test('the hover popup moves to the top-left for a pointer in the bottom-left, and back once well clear', async ({
  page,
}) => {
  desktopOnly('a mouse hovers');
  await openMap(page, 'zoom=0.6&x=1263&y=649');
  const popup = page.locator('#popup');
  const map = await canvasArea(page);
  const middle = (map.top + map.bottom) / 2;
  const popupTop = async () => (await popup.boundingBox())!.y;
  await hoverIn(page, await mapPart(page, 0, 0.5, 0, 0.5));
  expect(await popupTop()).toBeGreaterThan(middle);
  await hoverIn(page, await mapPart(page, 0, 0.5, 0.5, 1));
  expect(await popupTop()).toBeLessThan(middle);
  // Just past the middle it stays up, so a pointer there does not flip it back and forth.
  await hoverIn(page, await mapPart(page, 0.52, 0.58, 0.5, 1));
  expect(await popupTop()).toBeLessThan(middle);
  await hoverIn(page, await mapPart(page, 0.65, 1, 0.5, 1));
  expect(await popupTop()).toBeGreaterThan(middle);
});

test('Tab runs through the ☰, the panel, the legend, the popup, then the zoom buttons', async ({
  page,
}) => {
  desktopOnly('one layout is enough');
  await openMap(page, `search=${ABRAHAM}&verse=Genesis.17.5`);
  const regions: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const region = await page.evaluate(() => {
      const at = document.activeElement;
      for (const id of ['menu-toggle', 'panel', 'map-legend', 'popup', 'zoom-controls']) {
        if (at?.closest(`#${id}`)) return id;
      }
      return 'page';
    });
    if (region === 'page' && regions.length > 0) break;
    if (region !== regions.at(-1) && region !== 'page') regions.push(region);
  }
  expect(regions).toEqual(['menu-toggle', 'panel', 'map-legend', 'popup', 'zoom-controls']);
});

test('the menu closes when Tab leaves it', async ({ page }) => {
  desktopOnly('one layout is enough');
  await openMap(page, `search=${ABRAHAM}`);
  await page.locator('#menu-toggle').press('Enter');
  const menu = page.locator('#menu');
  await expect(menu).toBeVisible();
  const items = await menu.locator('.menu-item').count();
  for (let i = 0; i < items; i++) await page.keyboard.press('Tab');
  await expect(menu).toBeHidden();
});

test("Tab in a popup word's menu closes it, back to the word", async ({ page }) => {
  desktopOnly('a keyboard');
  await openMap(page, 'verse=Genesis.30.11');
  const word = page.locator('#popup .popup-word').first();
  await word.focus();
  await expect(async () => {
    if (await page.locator('.word-menu').count()) await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await expect(page.locator('.word-menu-choice').first()).toBeFocused({ timeout: 500 });
  }).toPass();
  await page.keyboard.press('Tab');
  await expect(page.locator('.word-menu')).toHaveCount(0);
  await expect(word).toBeFocused();
});

test('scrolling the results folds the open word and keeps the place in the list', async ({
  page,
}) => {
  desktopOnly('a wheel');
  await openMap(page, `search=${encodeURIComponent('אברהם,אלהיך')}`);
  await openFirstTerm(page);
  const list = page.locator('#search-results');
  await list.hover();
  await page.mouse.wheel(0, 300);
  await expect(page.locator('.term-row[data-open="true"]')).toHaveCount(0);
  expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

  // Typing after scrolling draws the list again from its top, which must not fold the word.
  await openFirstTerm(page);
  await page.locator('#search-input').pressSequentially(' ');
  await page.locator('#search-input').press('Backspace');
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(page.locator('#search-input')).toBeFocused();

  // A click reaches the result it was on, though folding moves the list.
  const result = page.locator('.search-result').nth(2);
  const ref = (await result.locator('.ref').textContent())!.trim();
  await result.click();
  await expect(page.locator('.term-row[data-open="true"]')).toHaveCount(0);
  await expect(page.locator('#popup.visible .ref-text')).toHaveText(ref);
});

test('dragging the map folds the open word, and Find opens it again', async ({ page }) => {
  desktopOnly("a press on a phone's map closes the whole sheet");
  await openMap(page, `search=${encodeURIComponent('אברהם,אלהיך')}`);
  const open = page.locator('.term-row[data-open="true"]');
  await openFirstTerm(page);
  await expect(open).toHaveCount(1);
  const canvas = (await page.locator('#canvas').boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.up();
  await expect(open).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+f');
  await expect(open.locator('.term-input')).toBeFocused();
});

test('↓ in the search box walks the hits, pinning each', async ({ page }) => {
  desktopOnly('a keyboard');
  await openMap(page, `search=${ABRAHAM}`);
  await openFirstTerm(page);
  await page.locator('#search-input').press('ArrowDown');
  const first = page.locator('.search-result').first();
  await expect(first).toBeFocused();
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).not.toBeNull();
  const pinned = new URL(page.url()).searchParams.get('verse');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.search-result').nth(1)).toBeFocused();
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).not.toBe(pinned);
});

test("a word searched from a hovered verse's popup leaves the popup up", async ({ page }) => {
  desktopOnly('a mouse hovers');
  await openMap(page, 'verse=Genesis.30.11&zoom=1.4');
  const canvas = (await page.locator('#canvas').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).searchParams.get('verse')).toBeNull();
  // The pointer leaves the map for the popup, which keeps the verse it last hovered.
  const word = page.locator('#popup .popup-word', { hasText: 'בגד' });
  await expect(async () => {
    await word.click();
    await expect(page.locator('.word-menu-choice').first()).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.locator('.word-menu-choice').first().click();
  await expect.poll(() => new URL(page.url()).searchParams.get('search')).not.toBeNull();
  await expect(page.locator('#popup')).toHaveClass(/\bvisible\b/);
});

test("a card's × during a story hands the map to the reader, the story still open", async ({
  page,
}) => {
  desktopTabletAndPhoneOnly();
  await openMap(page, 'story=tour&stop=liturgy_verse');
  const row = page.locator('.map-legend-row[data-panel="overlay"]');
  await row.locator('.map-legend-close').click();
  await expect(row).toBeHidden();
  // The link names the reader's own view rather than the stop.
  await expect.poll(() => new URL(page.url()).searchParams.get('story')).toBeNull();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'story');
});

test("the overlay card's × turns the overlay off, and Back brings it back", async ({ page }) => {
  desktopTabletAndPhoneOnly();
  await openMap(page, `search=${ABRAHAM}&overlay=haftarah`);
  await closeFromLegend(page, 'overlay');
  await expect(page.locator('.map-legend-row[data-panel="search"]')).toBeVisible();
});

test('the story reads each stop where it sits in the scrolling column', async ({ page }) => {
  desktopOnly('one layout that stacks the stops proves it');
  await openMap(page, 'story=tour&stop=intro');
  const offsets = await page.evaluate(() => {
    const content = document.getElementById('story-content')!;
    const top = content.getBoundingClientRect().top - content.scrollTop;
    return [...content.querySelectorAll<HTMLElement>('[data-stop-id]')].map((el) => ({
      id: el.dataset.stopId,
      by: el.offsetTop - (el.getBoundingClientRect().top - top),
    }));
  });
  expect(offsets.length).toBeGreaterThan(1);
  expect(offsets.filter(({ by }) => Math.abs(by) > 1)).toEqual([]);
});
