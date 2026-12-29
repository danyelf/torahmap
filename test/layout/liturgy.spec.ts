// The liturgy map's page, at /liturgy/.
import { expect, type Page } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { onlyOn, openMap, showSearchPanel, viaMenu } from '../browser/page.ts';
import { LITURGY_STATES } from './app.ts';
import { testPanelsOpen, testStates } from './check.ts';
import { asReturningReader } from './page.ts';
import { LITURGY_PATH } from '@torahmap/liturgy/page.ts';

testStates(LITURGY_STATES, LITURGY_PATH);
testPanelsOpen(LITURGY_PATH);

const dayShown = (page: Page) => page.locator('.day-list a[aria-current]').getAttribute('data-day');

test('a square from another day opens with no popup and no console error', async ({ page }) => {
  await asReturningReader(page);
  const errors = await openMap(page, 'day=shabbat&at=neila.4', LITURGY_PATH);
  await expect(page.locator('#popup.visible')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('an unknown day opens the weekday', async ({ page }) => {
  await asReturningReader(page);
  const errors = await openMap(page, 'day=pesach', LITURGY_PATH);
  await page.locator('.day-button').click();
  expect(await dayShown(page)).toBe('weekday');
  expect(errors).toEqual([]);
});

test('picking Yom Kippur from the title keeps the search', async ({ page }) => {
  await asReturningReader(page);
  const search = encodeURIComponent('ברוך');
  const errors = await openMap(page, `day=weekday&search=${search}`, LITURGY_PATH);
  // The search glides the camera to its first match, which can leave the title off a phone's
  // screen; the picker is driven by events so that the test needs no pan.
  await page.locator('.day-button').dispatchEvent('click');
  await Promise.all([
    page.waitForURL(/day=yom-kippur/),
    page.locator('.day-list a[data-day="yom-kippur"]').dispatchEvent('click'),
  ]);
  const params = new URL(page.url()).searchParams;
  expect(params.get('day')).toBe('yom-kippur');
  expect(params.get('search')).toBe('ברוך');
  expect(errors).toEqual([]);
});

test('a day in the search’s line opens with the same search and finds the number it gave', async ({
  page,
}) => {
  await asReturningReader(page);
  const search = 'אבינו מלכנו';
  const errors = await openMap(
    page,
    `day=shabbat&search=${encodeURIComponent(search)}`,
    LITURGY_PATH,
  );
  await showSearchPanel(page);
  const link = page.locator('.search-other-days a[href*="yom-kippur"]');
  const promised = (await link.textContent())!.match(/\d+/)![0];
  await Promise.all([page.waitForURL(/day=yom-kippur/), link.click()]);
  expect(new URL(page.url()).searchParams.get('search')).toBe(search);
  await showSearchPanel(page);
  await expect(page.locator('#search-hit-caption')).toContainText(new RegExp(`^${promised}\\b`));
  expect(errors).toEqual([]);
});

test('the day button stays tappable at Yom Kippur’s fitted zoom', async ({ page }) => {
  await asReturningReader(page);
  const errors = await openMap(page, 'day=yom-kippur', LITURGY_PATH);
  const box = await page.locator('.day-button').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(16);
  expect(errors).toEqual([]);
});

test('nothing on the map is painted over the open day list', async ({ page }) => {
  await asReturningReader(page);
  await openMap(page, 'day=weekday', LITURGY_PATH);
  await page.locator('.day-button').click();
  // elementFromPoint skips whatever takes no pointer events, as the names do.
  await page.addStyleTag({ content: '#map-labels * { pointer-events: auto !important; }' });
  const { under, over } = await page.locator('.day-list').evaluate((list) => {
    const box = list.getBoundingClientRect();
    const under = [...document.querySelectorAll('.map-name')].filter((name) => {
      const b = name.getBoundingClientRect();
      return b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top;
    });
    const over = new Set<string>();
    for (let x = box.left + 8; x < box.right - 8; x += 4) {
      for (let y = box.top + 8; y < box.bottom - 8; y += 4) {
        const top = document.elementFromPoint(x, y);
        if (!list.contains(top)) over.add(top?.textContent ?? 'nothing');
      }
    }
    return { under: under.length, over: [...over] };
  });
  expect(under, 'names the list covers').toBeGreaterThan(0);
  expect(over).toEqual([]);
});

test('on a small sideways phone every day can be reached above the legend and an open panel', async ({
  page,
}) => {
  onlyOn(['phone'], 'only a phone has the sheet');
  await asReturningReader(page);
  await page.setViewportSize({ width: 667, height: 331 });
  await openMap(page, 'day=weekday&overlay=sources', LITURGY_PATH);
  await viaMenu(page, 'overlay');
  await page.locator('.day-button').click();
  await expect(page.locator('#map-legend')).toBeVisible();
  const last = page.locator('.day-list a').last();
  await last.scrollIntoViewIfNeeded();
  expect(await page.locator('#map-labels').evaluate((layer) => layer.scrollTop)).toBe(0);
  await last.click({ timeout: 5000 });
  await page.waitForURL(/day=yom-kippur/);
});

test('a link in the Days popup opens the other day with that sentence pinned', async ({ page }) => {
  await asReturningReader(page);
  const errors = await openMap(
    page,
    'day=weekday&overlay=days&at=shacharit.604&zoom=3',
    LITURGY_PATH,
  );
  const sentence = await page.locator('#popup .popup-hebrew').textContent();
  await Promise.all([
    page.waitForURL(/day=yom-kippur/),
    page.locator('.other-days a[href*="yom-kippur"]').first().click(),
  ]);
  await expect(page.locator('#popup.pinned .other-days')).toBeVisible();
  // The two books point a sentence differently.
  const letters = (text: string | null) => text!.replace(/[^\u05d0-\u05ea]/g, '');
  expect(letters(await page.locator('#popup .popup-hebrew').textContent())).toBe(letters(sentence));
  const params = new URL(page.url()).searchParams;
  expect(params.get('overlay')).toBe('days');
  expect(errors).toEqual([]);
});

test('a verse on the Tanakh map links to the sentence that quotes it', async ({ page }) => {
  await asReturningReader(page);
  await openMap(page, 'overlay=liturgy&verse=Leviticus.8.34&zoom=2.5');
  const [liturgy] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#popup .overlay-info a').click(),
  ]);
  await expect(liturgy.locator('#popup.pinned .ref-detail')).toContainText('Leviticus 8:34');
});
