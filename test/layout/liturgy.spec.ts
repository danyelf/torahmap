// The liturgy map's page, at /liturgy/.
import { expect, type Page } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { openMap } from '../browser/page.ts';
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

test('the day button stays tappable at Yom Kippur’s fitted zoom', async ({ page }) => {
  await asReturningReader(page);
  const errors = await openMap(page, 'day=yom-kippur', LITURGY_PATH);
  const box = await page.locator('.day-button').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(16);
  expect(errors).toEqual([]);
});
