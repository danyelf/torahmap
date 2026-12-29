// Draws the mockups beside this file, by adding to the running page's own search panel.
// Run from the repo's root, with a dev server up:
// node docs/plans/2026-12-27-search-other-days/mockups.ts http://localhost:<port>
import { chromium, type Page } from 'playwright';
import { LAUNCH_ARGS } from '../../../test/browser/screens.ts';
import { VISITED_KEY } from '../../../packages/shell/src/visits.ts';

const origin = process.argv[2];
const out = (name: string) => new URL(`${name}.png`, import.meta.url).pathname;

const STYLE = `
  .elsewhere { font-size: 12px; color: #aaa; margin: 2px 0 6px; line-height: 1.7; }
  .elsewhere a { color: var(--accent); text-decoration: underline dotted; text-underline-offset: 3px; }
  .elsewhere .none { color: #777; }
  .elsewhere span, .elsewhere a { white-space: nowrap; }
  .day-heading { padding: 7px 10px; font-size: 12px; font-weight: 700; color: #ddd; background: #2a2a2a; border-bottom: 1px solid #333; }
  .day-count { margin-left: auto; padding-left: 1.2em; color: #aaa; }
  .day-count + .day-he, .day-he:has(+ .day-count) { margin-left: 0; }
`;

const browser = await chromium.launch({ args: LAUNCH_ARGS });

async function open(day: string, search: string, viewport = { width: 1100, height: 760 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  context.setDefaultTimeout(20_000);
  await context.addInitScript((key) => localStorage.setItem(key, 'true'), VISITED_KEY);
  const page = await context.newPage();
  await page.goto(`${origin}/liturgy/?day=${day}&search=${encodeURIComponent(search)}`);
  await page.locator('.day-button').waitFor();
  await page.waitForLoadState('networkidle');
  // A phone opens with the panel folded; its legend row opens it.
  if (!(await page.locator('#search-hit-caption').isVisible()))
    await page.locator('#map-legend button').first().click();
  await page.locator('#search-hit-caption').waitFor();
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: STYLE });
  return page;
}

type Count = [name: string, count: number];

/** Adds the line under the panel's count. */
const line = (page: Page, counts: Count[]) =>
  page.evaluate((counts) => {
    const div = document.createElement('div');
    div.className = 'elsewhere';
    div.innerHTML =
      'Other days: ' +
      counts
        .map(([name, n]) =>
          n ? `<a href="#">${name} ${n}</a>` : `<span class="none">${name} 0</span>`,
        )
        .join(' · ');
    document.querySelector('#search-hit-caption')!.after(div);
  }, counts);

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;

async function sheet(name: string, cells: [title: string, png: Buffer, width: number][]) {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body { margin: 0; background: #242424; color: #eee; font: 14px system-ui; }
    main { display: flex; gap: 32px; padding: 24px; width: max-content; align-items: flex-start; }
    h2 { font-size: 14px; margin: 0 0 10px; }
    img { display: block; }
  </style><main>${cells.map(([title, png, width]) => `<section><h2>${title}</h2><img width="${width}" src="${dataUrl(png)}"></section>`).join('')}</main>`);
  await page.locator('main').screenshot({ path: out(name) });
  await page.close();
}

const AVINU: Count[] = [
  ['Weekday', 59],
  ['Yom Tov', 2],
  ['Rosh Hashanah', 92],
  ['Yom Kippur', 185],
];
const KOL_NIDREI: Count[] = [
  ['Weekday', 0],
  ['Yom Tov', 0],
  ['Rosh Hashanah', 0],
  ['Yom Kippur', 1],
];
const panel = async (page: Page) => page.locator('#panel').screenshot();

const [a, none, b, c, phone] = [
  await open('shabbat', 'אבינו מלכנו'),
  await open('shabbat', 'כל נדרי'),
  await open('shabbat', 'אבינו מלכנו'),
  await open('shabbat', 'אבינו מלכנו'),
  await open('shabbat', 'אבינו מלכנו', { width: 390, height: 780 }),
];
await line(a, AVINU);
await line(none, KOL_NIDREI);
await sheet('line', [
  ['Found today and on every other day', await panel(a), 360],
  ['Not said today', await panel(none), 360],
]);

await b.locator('.day-button').dispatchEvent('click');
await b.evaluate((counts) => {
  const by = Object.fromEntries([...counts, ['Shabbat', 1]]);
  for (const link of document.querySelectorAll('.day-list a')) {
    const name = link.firstChild!.textContent!.trim();
    link.insertAdjacentHTML('beforeend', `<span class="day-count">${by[name]}</span>`);
  }
}, AVINU);
await c.evaluate(async () => {
  const list = document.querySelector('#search-results')!;
  const row = list.querySelector('.search-result')!;
  const heading = (text: string) =>
    Object.assign(document.createElement('div'), { className: 'day-heading', textContent: text });
  const quote = (he: string) =>
    he.replace(
      /(א[\u0591-\u05c7]*ב[\u0591-\u05c7]*י[\u0591-\u05c7]*נ[\u0591-\u05c7]*ו[\u0591-\u05c7]* מ[\u0591-\u05c7]*ל[\u0591-\u05c7]*כ[\u0591-\u05c7]*נ[\u0591-\u05c7]*ו[\u0591-\u05c7]*)/,
      '<mark style="background:none;color:#6cb2f7">$1</mark>',
    );
  list.prepend(heading('Shabbat 1'));
  for (const [slug, name, count] of [
    ['weekday', 'Weekday', 59],
    ['yom-tov', 'Yom Tov', 2],
  ] as const) {
    const [structure, texts] = await Promise.all(
      ['structure', 'texts'].map((f) =>
        fetch(`/data/liturgy/${slug}/${f}.json`).then((r) => r.json()),
      ),
    );
    list.append(heading(`${name} ${count}`));
    let shown = 0;
    for (const service of structure.services)
      for (const section of service.sections)
        for (const prayer of section.prayers)
          for (const square of prayer.squares) {
            const he = texts.he[square.id] ?? '';
            if (shown === 4 || !he.replace(/[\u0591-\u05c7]/g, '').includes('אבינו מלכנו'))
              continue;
            shown++;
            const copy = row.cloneNode(true) as HTMLElement;
            const ref = copy.querySelector('.ref')!;
            ref.lastChild!.textContent = `${section.name} › ${prayer.name}`;
            copy.querySelector('.snippet')!.innerHTML = quote(he);
            list.append(copy);
          }
  }
});
await sheet('others', [
  ['B. Counts in the day list', await b.screenshot(), 720],
  ['C. The other days’ sentences in the results', await panel(c), 360],
]);

await line(phone, AVINU);
await phone.screenshot({ path: out('phone') });
await browser.close();
