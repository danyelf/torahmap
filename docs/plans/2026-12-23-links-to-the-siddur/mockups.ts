// Draws the mockups beside this file, by changing the running pages' own popup and caption.
// Run from the repo's root, with a dev server up:
// node docs/plans/2026-12-23-links-to-the-siddur/mockups.ts http://localhost:<port>
import { chromium, type Locator, type Page } from 'playwright';
import { LAUNCH_ARGS } from '../../../test/browser/screens.ts';
import { VISITED_KEY } from '../../../packages/shell/src/visits.ts';

const origin = process.argv[2];
const out = (name: string) => new URL(`${name}.png`, import.meta.url).pathname;

const icon = (inside: string) =>
  `<span class="icon"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1c1c1e" stroke="#444" />${inside}</svg></span>`;
const samech = (x: number, size: number) =>
  `<text x="${x}" y="${16 + size * 0.3}" font-size="${size}" font-weight="700" text-anchor="middle" fill="#6cb2f7" font-style="normal" font-family="Times New Roman">ס</text>`;
const badge =
  '<circle cx="23" cy="23" r="8" fill="#1c1c1e" /><path d="M19.5 17.5v11l9-5.5z" fill="#ffd166" />';
const MAP = icon(samech(16, 27));
const PLAY = icon(samech(14, 25) + badge);

const STYLE = `
  .icon { display: inline-block; flex: none; width: 18px; height: 18px; vertical-align: -4px; }
  .icon svg { display: block; }
  .word-menu { min-width: 0; }
  .word-menu-choice { gap: 8px; align-items: center; }
  .word-menu-choice.hovered { background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .row { display: flex; gap: 8px; }
  .caption-verse .icon { margin-left: 6px; }
`;

const browser = await chromium.launch({ args: LAUNCH_ARGS });

async function open(
  path: string,
  ready: string,
  viewport = { width: 1000, height: 700 },
): Promise<Page> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript((key) => localStorage.setItem(key, 'true'), VISITED_KEY);
  const page = await context.newPage();
  await page.goto(origin + path);
  await page.locator(ready).first().waitFor();
  // A file landing later, or the map settling, would redraw the popup over the mockup.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: STYLE });
  return page;
}

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;
const picture = async (of: Locator) => dataUrl(await of.screenshot());

/** Draws titled pictures on a sheet. */
async function sheet(name: string, columns: string, cells: [string, string, number][]) {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body { margin: 0; background: #242424; color: #eee; font: 14px system-ui; }
    main { display: grid; grid-template-columns: ${columns}; gap: 26px 32px; padding: 24px; width: max-content; }
    h2 { font-size: 14px; margin: 0 0 10px; }
    img { display: block; }
  </style><main>${cells.map(([title, src, width]) => `<section><h2>${title}</h2><img width="${width}" src="${src}"></section>`).join('')}</main>`);
  await page.locator('main').screenshot({ path: out(name) });
  await page.close();
}

const VERSE = '/?overlay=liturgy&verse=Psalms.92.2&zoom=2.5';
const LINK = '#popup .overlay-info a';
type Row = [icon: string, label: string];
const TODAY: Row[] = [
  [MAP, 'Siddur'],
  [PLAY, 'Animated Torahmap'],
];
const LATER: Row[] = [
  [MAP, 'Siddur'],
  [PLAY, 'Animated Torahmap: evening'],
  [PLAY, 'Animated Torahmap: morning'],
];

/** Marks the first `marked` days as opening a menu, and opens the first one's when it has rows. */
async function offer(page: Page, marked: number, rows: Row[]) {
  await page.evaluate(
    ({ link, marked, rows }) => {
      document.querySelector('.word-menu')?.remove();
      const days = [...document.querySelectorAll<HTMLElement>(link)];
      days.forEach((day, i) => {
        day.textContent = day.textContent!.replace(' ▾', '') + (i < marked ? ' ▾' : '');
      });
      if (rows.length === 0) return;
      const box = days[0].getBoundingClientRect();
      const menu = document.createElement('div');
      menu.className = 'word-menu';
      menu.style.left = `${box.left}px`;
      menu.style.top = `${box.bottom + 6}px`;
      menu.innerHTML = rows
        .map(
          ([icon, label], i) =>
            `<button class="word-menu-choice${i === 1 ? ' hovered' : ''}">${icon}<span>${label}</span></button>`,
        )
        .join('');
      document.body.append(menu);
    },
    { link: LINK, marked, rows },
  );
}

const tanakh = await open(VERSE, LINK);
/** The popup, and as much beside it as the widest menu needs. */
async function popup(): Promise<string> {
  const { x, y, width, height } = (await tanakh.locator('#popup').boundingBox())!;
  const png = await tanakh.screenshot({ clip: { x, y, width: width + 40, height } });
  if (!(await tanakh.locator(LINK).first().textContent())!.includes('▾'))
    throw new Error('The popup was redrawn over the mockup');
  return dataUrl(png);
}
const cells: [string, string, number][] = [];
await offer(tanakh, 1, []);
cells.push(['The popup: ▾ marks a day with a choice', await popup(), 360]);
await offer(tanakh, 1, TODAY);
cells.push(['After a click on Shabbat', await popup(), 360]);
await offer(tanakh, 1, LATER);
cells.push(['Later, if Shabbat has two animations', await popup(), 360]);
await sheet('menu', 'repeat(3, 360px)', cells);

const phone = await open(VERSE, LINK, { width: 390, height: 780 });
await offer(phone, 1, TODAY);
await phone.screenshot({ path: out('phone') });

const liturgy = await open(
  '/liturgy/?day=shabbat&overlay=sources&at=shacharit.536&zoom=2.5',
  '#popup .popup-hebrew',
);
await liturgy.locator('#popup .overlay-info').evaluate((el, html) => {
  el.innerHTML = html;
  (el as HTMLElement).style.display = 'block';
}, `<div class="row">${PLAY}<a class="text-link" href="#">Animated Torahmap</a></div>`);

const siddur = await open('/siddur/?at=94', '.caption-verse a');
await siddur
  .locator('.caption-verse')
  .evaluate((el, icon) => el.insertAdjacentHTML('beforeend', icon), MAP);
await sheet('between', '900px', [
  [
    'On the liturgy map, a sentence of Shabbat morning',
    await picture(liturgy.locator('#popup')),
    320,
  ],
  [
    'On the animation, after the link to the Tanakh map',
    await picture(siddur.locator('#player')),
    900,
  ],
]);

await browser.close();
