// The welcome page: its layout, its links to the maps, and what it records.
import { expect } from '@playwright/test';
import { SECTIONS } from '@torahmap/welcome/questions.ts';
import { TANAKH } from '@torahmap/site';
import { test } from '../browser/fakeMap.ts';
import {
  allLoaded,
  collectErrors,
  desktopOnly,
  openMap,
  param,
  recordEvents,
  sentFields,
} from '../browser/page.ts';
import { attachScreenshot, desktopAndPhoneOnly } from './page.ts';

const [first] = SECTIONS[0].questions;
const link = (id: string) => `a[data-question="${id}"]`;

/** The least height a finger can tap. */
const TAP = 44;

test('welcome', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/');
  // The pictures load as they are scrolled to.
  for (const picture of await page.locator('img').all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  await page.evaluate(() => scrollTo(0, 0));
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll, 'nothing runs off the side').toBeLessThanOrEqual(client);
  if (info.project.name === 'phone')
    for (const question of await page.locator('a[data-question]').all())
      expect((await question.boundingBox())!.height).toBeGreaterThanOrEqual(TAP);
  expect(errors).toEqual([]);
  await attachScreenshot(page, info, { fullPage: true });
});

test('a question opens its map with the answer showing, and Back returns', async ({ page }) => {
  desktopAndPhoneOnly();
  await page.goto('/');
  await page.locator(link(first.id)).click();
  await allLoaded(page);
  expect(new URL(page.url()).pathname).toBe(TANAKH.path);
  expect(param(page, 'search')).toBe(new URLSearchParams(first.query).get('search'));
  await expect(page.locator('.map-legend-row[data-panel="search"]')).toBeVisible();
  await page.goBack();
  await expect(page.locator(link(first.id))).toBeVisible();
});

test('the questions are links without a script', async ({ browser, baseURL }) => {
  desktopOnly('a page with no script is the same on every screen');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  for (const { id } of SECTIONS.flatMap((s) => s.questions))
    await expect(page.locator(link(id))).toHaveAttribute('href', /^\//);
  await context.close();
});

test('a map’s menu leads to it', async ({ page }) => {
  desktopAndPhoneOnly();
  await openMap(page, '');
  await page.locator('#menu-toggle').click();
  await page.locator('.menu-item[data-action="home"]').click();
  await expect(page.locator(link(first.id))).toBeVisible();
});

test('it records the visit, and the question opened', async ({ page }) => {
  desktopOnly('what is recorded does not depend on the screen');
  await recordEvents(page);
  await page.goto('/');
  await expect.poll(() => sentFields(page, 'welcome_view')).toEqual([{ referrer: '' }]);
  await page.locator(link(first.id)).click();
  await expect.poll(() => sentFields(page, 'question_open')).toEqual([{ question: first.id }]);
});
