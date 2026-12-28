// Draws the mockups beside this file, by changing the running page's own popup and panel.
// Run from the repo's root, with a dev server up:
// node docs/plans/2026-12-27-talmud-verse-links/mockups.ts http://localhost:<port>
import { readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { LAUNCH_ARGS } from '../../../test/browser/screens.ts';
import { VISITED_KEY } from '../../../packages/shell/src/visits.ts';

const origin = process.argv[2];
const out = (name: string) => new URL(`${name}.png`, import.meta.url).pathname;
const read = (path: string) =>
  JSON.parse(readFileSync(new URL(`../../../public/data/talmud/${path}`, import.meta.url), 'utf8'));

const VERSE = 'Leviticus.19.18';

/** The passages citing the verse, by tractate, in the Talmud's order. */
const cited: [tractate: string, places: string[]][] = [];
for (const { name, amudim } of read('structure.json').tractates) {
  const text = read(`texts/${name}.json`);
  const places: string[] = [];
  amudim.forEach(({ daf, amud, segmentCount }: any, ai: number) => {
    for (let si = 0; si < segmentCount; si++) {
      const here = [text.citations, text.englishCitations].flatMap((by) => by[ai]?.[si] ?? []);
      if (here.some((c) => c.verse === VERSE)) places.push(`${daf}${amud}:${si + 1}`);
    }
  });
  if (places.length > 0) cited.push([name, places]);
}

const browser = await chromium.launch({ args: LAUNCH_ARGS });

async function open(viewport: { width: number; height: number }): Promise<Page> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript((key) => localStorage.setItem(key, 'true'), VISITED_KEY);
  const page = await context.newPage();
  await page.goto(`${origin}/?overlay=references&category=Talmud&verse=${VERSE}&zoom=2.5`);
  await page.locator('#popup .overlay-info').first().waitFor();
  // A file landing later, or the map settling, would redraw the popup over the mockup.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  return page;
}

/** The popup's line, each tractate a link, and the menu of the one with most passages. */
async function inPopup(page: Page, menu: boolean) {
  await page.evaluate(
    ({ cited, menu }) => {
      const info = document.querySelector<HTMLElement>('#popup .overlay-info')!;
      const links = cited.map(
        ([name, places]) =>
          `<a class="text-link" href="#">${name.replace(/ /g, '\u00a0')}${places.length > 1 ? '\u00a0▾' : ''}</a>` +
          (places.length > 1 ? `\u00a0${places.length}` : ''),
      );
      info.innerHTML = `<div>${info.textContent}<br>On the Talmud map: ${links.join(', ')}</div>`;
      if (!menu) return;
      const most = cited.reduce((a, b) => (b[1].length > a[1].length ? b : a));
      const link = [...info.querySelectorAll('a')].find((a) =>
        a.textContent!.startsWith(most[0].replace(/ /g, '\u00a0')),
      )!;
      const box = link.getBoundingClientRect();
      const pop = document.createElement('div');
      pop.style.cssText =
        'position:fixed;z-index:200;padding:6px;background:#1e1e1e;border:1px solid #444;border-radius:4px;box-shadow:0 4px 16px #0008;font-size:13px;color:#eee;';
      pop.innerHTML = most[1]
        .map(
          (p, i) =>
            `<div style="padding:8px;border-radius:3px;${i === 1 ? 'background:#2b3d50' : ''}">${most[0]} ${p}</div>`,
        )
        .join('');
      document.body.append(pop);
      const { width, height } = pop.getBoundingClientRect();
      pop.style.left = `${Math.min(box.left, innerWidth - 8 - width)}px`;
      const below = box.bottom + 6;
      pop.style.top = `${below + height < innerHeight - 8 ? below : box.top - 6 - height}px`;
    },
    { cited, menu },
  );
}

/** The panel's list, as a commentator's citations have, a row per tractate. */
async function inPanel(page: Page) {
  await page.locator('#overlay-focus').evaluate(
    (el, { cited }) => {
      el.innerHTML = `<div class="citation-list"><p>Where the Babylonian Talmud cites it</p><div class="citation-rows">${cited
        .map(
          ([name, places]) =>
            `<div class="citation-row"><span class="citation-place">${name}</span>${places.map((p) => `<a href="#">${p}</a>`).join('')}</div>`,
        )
        .join('')}</div></div>`;
    },
    { cited },
  );
}

const DESKTOP = { width: 1100, height: 760 };
const PHONE = { width: 390, height: 780 };

const shots: Promise<void>[] = [
  (async () => {
    const page = await open(DESKTOP);
    await inPopup(page, true);
    await page.screenshot({ path: out('popup') });
  })(),
  (async () => {
    const page = await open(DESKTOP);
    await inPanel(page);
    await page.screenshot({ path: out('panel') });
  })(),
  (async () => {
    const page = await open(PHONE);
    await inPopup(page, true);
    await page.screenshot({ path: out('popup-phone') });
  })(),
];
await Promise.all(shots);
await browser.close();
