import { TANAKH } from '@torahmap/site';
import { expect, type Page } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { CHROME, type State } from './app.ts';
import { apart, notShownInFull, outsideOf, overlapping, tooSmallToTouch } from './geometry.ts';
import { KNOWN, SMALL_CONTROLS } from './known.ts';
import { openMap, viaMenu } from '../browser/page.ts';
import { ON_A_LAPTOP_TOO } from '../browser/screens.ts';
import { PANELS } from '@torahmap/shell/frame.ts';
import { isPhone } from '../../packages/shell/src/phone.ts';
import { asReturningReader, attachScreenshot, boxes, clippedText, shown } from './page.ts';

/** The selectors the rules measure, which belong to the interface being tested. */
export interface Chrome {
  /** Fixed-position chrome that must not overlap itself. */
  fixed: string;
  /** A dialog, which covers the rest by design but must fit the screen. */
  modal?: string;
  map: string;
  panel: string;
  interactive: string;
  text: string;
}

export const RULES = [
  'chrome-in-viewport',
  'chrome-apart',
  'map-clear-of-panel',
  'text-not-clipped',
  'touch-targets',
  'expected-shown',
] as const;

export type Rule = (typeof RULES)[number];

// WCAG 2.2 AA (success criterion 2.5.8) sets 24×24 as its minimum; this
// interface is a map to read, not a panel of buttons, so it isn't held to
// the stricter 44px some style guides prefer.
const TOUCH_MIN = 24;

/** Each rule's violations on the page as it is; touch targets only on a touch screen. */
export async function measureLayout(
  page: Page,
  chrome: Chrome,
  expected: string[] = [],
): Promise<Partial<Record<Rule, string[]>>> {
  const screen = { x: 0, y: 0, ...page.viewportSize()! };
  const onScreen = [chrome.fixed, chrome.interactive, chrome.modal].filter(Boolean).join(', ');
  const touch = test.info().project.use.hasTouch;
  const [inViewport, fixed, map, panel, text, interactive, found] = await Promise.all([
    boxes(page, onScreen),
    boxes(page, chrome.fixed),
    boxes(page, chrome.map),
    boxes(page, chrome.panel),
    clippedText(page, chrome.text),
    touch ? shown(page, chrome.interactive) : null,
    Promise.all(expected.map((selector) => shown(page, selector))),
  ]);
  const out: Partial<Record<Rule, string[]>> = {
    'chrome-in-viewport': outsideOf(inViewport, screen),
    'chrome-apart': overlapping(fixed),
    'map-clear-of-panel': apart(map, panel),
    'text-not-clipped': text,
    'expected-shown': expected.flatMap((selector, i) => notShownInFull(selector, found[i], screen)),
  };
  // A control that shows at all is measured whole: one cut off by the edge of a
  // scrolling panel is as big as it is once scrolled to.
  if (interactive) {
    const touchable = interactive.flatMap(({ full, visible }) =>
      visible && !SMALL_CONTROLS.includes(full.name) ? [full] : [],
    );
    out['touch-targets'] = tooSmallToTouch(touchable, TOUCH_MIN);
  }
  return out;
}

/** Measures the page and fails on every violation that `KNOWN` does not record exactly. */
async function checkLayout(page: Page, state: State): Promise<void> {
  const info = test.info();
  const measured = await measureLayout(page, CHROME, state.shown);
  for (const rule of RULES) {
    const violations = measured[rule];
    if (!violations) continue;
    const key = `${state.name}/${info.project.name}/${rule}`;
    const known = KNOWN[key];
    if (!known) {
      expect.soft(violations, key).toEqual([]);
    } else if (JSON.stringify(violations) === JSON.stringify(known.violations)) {
      info.annotations.push({
        type: 'known layout defect',
        description: `${key}: ${known.reason}`,
      });
    } else {
      expect
        .soft(violations, `${key} no longer measures what known.ts records: update or remove it`)
        .toEqual(known.violations);
    }
  }
}

/** Waits for a phone's map to make room for the sheet, which main.ts measures after it changes height. */
async function sheetMeasured(page: Page): Promise<void> {
  if (!(await page.evaluate(isPhone))) return;
  await expect
    .poll(() =>
      page.evaluate(() => {
        if (document.body.hasAttribute('data-full')) return true;
        const sheet = document.getElementById('panel')!;
        const recorded = getComputedStyle(document.documentElement).getPropertyValue(
          '--sheet-shown',
        );
        return recorded === `${sheet.offsetHeight}px`;
      }),
    )
    .toBe(true);
}

/** A test for each of `states` on the page at `path`: open it, screenshot it, and check its layout. */
export function testStates(states: readonly State[], path: string = TANAKH.path): void {
  for (const state of states) {
    test(state.name, { tag: state.laptopToo ? ON_A_LAPTOP_TOO : [] }, async ({ page }, info) => {
      if (state.returning) await asReturningReader(page);
      const errors = await openMap(page, state.link, path);
      await state.then?.(page);
      await sheetMeasured(page);
      expect(errors, `page errors after opening ${state.name}`).toEqual([]);
      await attachScreenshot(page, info);
      await checkLayout(page, state);
      expect(errors, 'page errors while measuring').toEqual([]);
    });
  }
}

/** A test that every panel in the menu of the page at `path` opens with something in it. */
export function testPanelsOpen(path: string = TANAKH.path): void {
  test('every panel in the menu opens with something in it', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'what a panel holds does not depend on the screen');
    const errors = await openMap(page, '', path);
    await page.locator('#menu-toggle').click();
    const actions = await page
      .locator('.menu-item:visible')
      .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.action));
    await page.locator('#menu-toggle').click();
    const panels = PANELS.filter((panel) => actions.includes(panel));
    expect(panels.length, 'panels in the menu').toBeGreaterThan(0);
    for (const panel of panels) {
      await viaMenu(page, panel);
      await expect(page.locator(`#${panel}-panel`), panel).toHaveText(/\S/);
      expect(errors, `page errors after opening ${panel}`).toEqual([]);
    }
  });
}
