// Draws the mockups beside this file, by changing the running pages' own popup and caption.
// Run from the repo's root, with a dev server up:
// node docs/plans/2026-12-23-links-to-the-siddur/mockups.ts http://localhost:<port>
import { chromium, type Locator, type Page } from 'playwright';
import { LAUNCH_ARGS } from '../../../test/browser/screens.ts';
import { VISITED_KEY } from '../../../packages/shell/src/visits.ts';

const origin = process.argv[2];
const out = (name: string) => new URL(`${name}.png`, import.meta.url).pathname;

const tile = (inside: string) =>
  `<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1c1c1e" stroke="#444" />${inside}</svg>`;
const samech = (x: number, size: number) =>
  `<text x="${x}" y="${16 + size * 0.3}" font-size="${size}" font-weight="700" text-anchor="middle" fill="#6cb2f7" font-style="normal" font-family="Times New Roman">ס</text>`;
const speedLines =
  '<path d="M3 11h8M5 16.5h5M3 22h8" stroke="#6cb2f7" stroke-width="2.2" stroke-linecap="round" />';
const badge =
  '<circle cx="23" cy="23" r="8" fill="#1c1c1e" /><path d="M19.5 17.5v11l9-5.5z" fill="#ffd166" />';
const grid = [6, 13, 20]
  .flatMap((x) => [6, 13, 20].map((y) => [x, y]))
  .map(
    ([x, y], i) =>
      `<rect x="${x}" y="${y}" width="6" height="6" fill="${i % 3 === 1 ? '#ffd166' : '#6cb2f7'}" />`,
  )
  .join('');
const hop =
  '<path d="M7 20C8 5 23 5 25 18" fill="none" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round" /><rect x="4" y="20" width="7" height="7" fill="#6cb2f7" /><rect x="21.5" y="20" width="7" height="7" fill="#6cb2f7" />';

const PAIRS = {
  speed: [tile(samech(16, 27)), tile(samech(20.5, 24) + speedLines)],
  badge: [tile(samech(16, 27)), tile(samech(14, 25) + badge)],
  hop: [tile(grid), tile(hop)],
};

const [mapIcon, playIcon] = PAIRS.badge.map((svg) => `<a class="icon" href="#">${svg}</a>`);
const [yourMap, yourPlay] = PAIRS.speed.map((svg) => `<a class="icon" href="#">${svg}</a>`);
const plain = (icon: string) =>
  icon.replace('<a class="icon" href="#">', '<i class="icon">').replace('</a>', '</i>');
const a = (text: string) => `<a href="#">${text}</a>`;

// Psalms 92:2's days, as if Yom Kippur had an animated siddur too.
const DAYS: [string, number, boolean][] = [
  ['Shabbat', 3, true],
  ['Yom Tov', 2, false],
  ['Rosh Hashanah', 1, false],
  ['Yom Kippur', 1, true],
];
const list = (day: (name: string, times: number, animated: boolean) => string) =>
  DAYS.map((d) => `<span class="keep">${day(...d)}</span>`).join(', ');
const mapDays = list((name, times) => `${a(name)}&nbsp;${times}`);

const CHOICES: [string, string][] = [
  [
    '1. Two icons after each day (yours)',
    `Quoted 7 times: ${list((name, times, animated) => `${name}&nbsp;${times} ${yourMap}${animated ? yourPlay : ''}`)}`,
  ],
  [
    '2. The day opens the map; an icon after it opens the animation',
    `Quoted 7 times: ${list((name, times, animated) => `${a(name)}&nbsp;${times}${animated ? ` ${playIcon}` : ''}`)}`,
  ],
  [
    '3. A line for each kind of page (recommended)',
    `<div class="row">${plain(mapIcon)}<span>Quoted 7 times: ${mapDays}</span></div>
     <div class="row">${plain(playIcon)}<span>Animated: ${a('Shabbat morning')}, ${a('Yom Kippur')}</span></div>`,
  ],
  [
    '4. A line for each day',
    `Quoted 7 times<table>${DAYS.map(([name, times, animated]) => `<tr><td>${name}</td><td>${times}</td><td>${a('Map')}</td><td>${animated ? a('Animation') : ''}</td></tr>`).join('')}</table>`,
  ],
  [
    '5. A switch says where the days open',
    `<div class="switch"><b>Map</b><span>Animation</span></div>Quoted 7 times: ${mapDays}`,
  ],
  ['6. One link; the choice is a switch on the page it opens', `Quoted 7 times: ${mapDays}`],
];

const STYLE = `
  .icon { display: inline-block; width: 18px; height: 18px; vertical-align: -4px; margin-left: 2px; }
  .icon svg { display: block; }
  .keep { white-space: nowrap; }
  .row { display: flex; gap: 8px; margin-block: 3px; }
  .row .icon { flex: none; margin: 0; }
  .overlay-info table { border-spacing: 14px 2px; margin-left: -14px; }
  .switch { display: flex; width: max-content; border: 1px solid #47607a; border-radius: 6px; font-style: normal; overflow: hidden; margin-bottom: 6px; }
  .switch > * { padding: 2px 10px; }
  .switch b { background: #2b4a68; color: #fff; }
  .caption-verse .icon { margin-left: 6px; }
`;

const browser = await chromium.launch({ args: LAUNCH_ARGS });
const context = await browser.newContext({
  viewport: { width: 1000, height: 700 },
  deviceScaleFactor: 2,
});
await context.addInitScript((key) => localStorage.setItem(key, 'true'), VISITED_KEY);

async function open(path: string, ready: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(origin + path);
  await page.locator(ready).first().waitFor();
  await page.addStyleTag({ content: STYLE });
  return page;
}

const picture = async (of: Locator) =>
  `data:image/png;base64,${(await of.screenshot()).toString('base64')}`;

/** Draws titled pictures or HTML on a sheet. */
async function sheet(name: string, columns: number, width: number, cells: [string, string][]) {
  const page = await context.newPage();
  await page.setContent(`<style>
    body { margin: 0; background: #242424; color: #eee; font: 14px system-ui; }
    main { display: grid; grid-template-columns: repeat(${columns}, ${width}px); gap: 26px 32px; padding: 24px; width: max-content; }
    h2 { font-size: 14px; margin: 0 0 10px; }
    p { color: #bbb; margin: 8px 0 0; }
    img { display: block; max-width: 100%; }
    .size { display: flex; align-items: center; gap: 14px; }
    .size svg { display: block; }
  </style><main>${cells.map(([title, html]) => `<section><h2>${title}</h2>${html}</section>`).join('')}</main>`);
  await page.locator('main').screenshot({ path: out(name) });
  await page.close();
}

const tanakh = await open('/?overlay=liturgy&verse=Psalms.92.2&zoom=2.5', '#popup .overlay-info a');
const popups: [string, string][] = [];
for (const [title, html] of CHOICES) {
  await tanakh.locator('#popup .overlay-info').evaluate((el, html) => (el.innerHTML = html), html);
  popups.push([title, `<img width="320" src="${await picture(tanakh.locator('#popup'))}">`]);
}
await sheet('choices', 3, 320, popups);

const sized = (svg: string, size: number) =>
  svg.replace('<svg', `<svg width="${size}" height="${size}"`);
await sheet(
  'icons',
  3,
  250,
  (
    [
      ['a. Samech, and samech with speed lines (yours)', PAIRS.speed],
      ['b. Samech, and samech with a play mark', PAIRS.badge],
      ['c. Squares, and one verse hopping to another', PAIRS.hop],
    ] as const
  ).map(([title, pair]) => [
    title,
    [64, 18]
      .map(
        (size) =>
          `<div class="size" style="margin-bottom:12px">${pair.map((svg) => sized(svg, size)).join('')}</div>`,
      )
      .join(''),
  ]),
);

const liturgy = await open(
  '/liturgy/?day=shabbat&overlay=sources&at=shacharit.536&zoom=2.5',
  '#popup .popup-hebrew',
);
await liturgy.locator('#popup .overlay-info').evaluate(
  (el, html) => {
    el.innerHTML = html;
    (el as HTMLElement).style.display = 'block';
  },
  `<div class="row">${plain(playIcon)}<span>Animated: ${a('Shabbat morning')}</span></div>`,
);
const sentence = await picture(liturgy.locator('#popup'));

const siddur = await open('/siddur/?at=94', '.caption-verse');
await siddur.locator('.caption-verse').evaluate((el, icon) => {
  const verse = el.textContent;
  el.innerHTML = `<img src="/favicon.png" style="width:18px;height:18px;vertical-align:-4px;margin-right:4px"><u>${verse}</u>${icon}`;
}, mapIcon);
const caption = await picture(siddur.locator('#player'));
await sheet('between', 1, 900, [
  ['On the liturgy map, a sentence of Shabbat morning', `<img width="320" src="${sentence}">`],
  [
    "On the siddur, after the verse's link to the Tanakh map (#842)",
    `<img width="900" src="${caption}">`,
  ],
]);

await browser.close();
