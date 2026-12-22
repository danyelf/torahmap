// Draws the choices for the Days overlay's legend and popup on the real map, against a running dev
// server: node experiments/liturgy-days/mock.mjs <dev server> <out dir>
// Throwaway: it swaps in legends, colors and popup text in the browser, and changes no app code.
import { readFileSync } from 'node:fs';
import { chromium, devices } from 'playwright';

const [server, out] = process.argv.slice(2);
const NAMES = {
  weekday: 'Weekday',
  shabbat: 'Shabbat',
  'yom-tov': 'Yom Tov',
  'rosh-hashanah': 'Rosh Hashanah',
  'yom-kippur': 'Yom Kippur',
};
const read = (day, file) =>
  JSON.parse(readFileSync(`public/data/liturgy/${day}/${file}.json`, 'utf8'));
const keyOf = (text = '') =>
  text
    .replace(/\u05be/g, ' ')
    .replace(/[\u0591-\u05c7]/g, '')
    .replace(/[^\u05d0-\u05ea]+/g, ' ')
    .trim();

const places = new Map();
const keys = {};
for (const day of Object.keys(NAMES)) {
  const { he } = read(day, 'texts');
  keys[day] = {};
  for (const service of read(day, 'structure').services)
    for (const section of service.sections)
      for (const { id } of section.prayers.flatMap((p) => p.squares)) {
        const key = keyOf(he[id]);
        if (key.split(' ').length < 3) continue;
        keys[day][id] = key;
        if (!places.has(key)) places.set(key, []);
        const name = service.sections.length > 1 ? section.name : '';
        places.get(key).push({ day, service: service.name, section: name, id });
      }
}
const daysOf = (key) => Object.keys(NAMES).filter((d) => places.get(key).some((p) => p.day === d));

const link = (text) => `<a href="#">${text}</a>`;
const place = (p) => (p.section ? `${p.service} › ${p.section}` : p.service);
const firsts = (list, name) => [...new Map(list.map((p) => [name(p), p])).keys()];
const row = (day, body) =>
  `<div style="display:grid;grid-template-columns:104px 1fr;gap:8px;margin-top:4px"><span>${NAMES[day]}</span><span>${body}</span></div>`;
/** The popup's lines for a sentence, each way of listing its other days. */
const LISTS = {
  hover: (key) =>
    `Said on ${daysOf(key)
      .map((d) => NAMES[d])
      .join(', ')}`,
  services: (key, day) =>
    'Also said on' +
    daysOf(key)
      .filter((d) => d !== day)
      .map((d) => {
        const there = places.get(key).filter((p) => p.day === d);
        const all = firsts(there, place);
        const shown = all.length === 1 ? all : firsts(there, (p) => p.service);
        return row(d, shown.map(link).join(' · '));
      })
      .join(''),
  every: (key, day) =>
    'Also said on' +
    daysOf(key)
      .filter((d) => d !== day)
      .map((d) => {
        const there = places.get(key).filter((p) => p.day === d);
        return row(d, firsts(there, place).map(link).join('<br>'));
      })
      .join(''),
};

const FIVE = 'Weekday, Shabbat, Yom Tov, Rosh Hashanah, Yom Kippur';
const COLORS = ['#c9ced4', '#b5e0cc', '#6cc3a0', '#1b9e77', '#0b5a43'];
const COUNTS = [
  'Only on this day',
  'On 2 of the days',
  'On 3 of the days',
  'On 4 of the days',
  'On every day',
];
/** The weekday's commonest sets of days, each its own color. */
const SETS = [
  ['weekday', 'Only Weekday', '#c9ced4'],
  ['weekday,yom-kippur', 'Also Yom Kippur', '#c2257a'],
  ['weekday,rosh-hashanah,yom-kippur', 'Also Rosh Hashanah, Yom Kippur', '#e6a817'],
  [Object.keys(NAMES).join(), 'Every day', '#1b9e77'],
  ['', 'Other mixes', '#5b7fb5'],
];
const setAt = (key) => {
  const at = SETS.findIndex(([days]) => days === daysOf(key).join());
  return (at < 0 ? SETS.length - 1 : at) + 1;
};

const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
async function shot(name, { sets = false, at, list, zoom = 3, phone = false }) {
  const context = await browser.newContext(
    phone ? devices['iPhone 13'] : { viewport: { width: 1200, height: 760 } },
  );
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('torahMap.visited', 'true'));
  const [colors, names] = sets ? [SETS.map((s) => s[2]), SETS.map((s) => s[1])] : [COLORS, COUNTS];
  const description = sets
    ? 'Which of the five days each sentence is said on.'
    : `On how many of the five days each sentence is said: ${FIVE}.`;
  await page.route('**/overlays/days.ts*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `import { countOverlay, swatches } from '/apps/liturgy/src/overlays/swatchOverlay.ts';
export const daysOverlay = countOverlay({ id: 'days', name: 'Days', description: ${JSON.stringify(description)} },
  swatches(${JSON.stringify(colors)}, ${JSON.stringify(names)}), (item) => item.square.days);`,
    }),
  );
  if (sets)
    await page.route('**/weekday/structure.json*', (route) => {
      const structure = read('weekday', 'structure');
      for (const s of structure.services)
        for (const q of s.sections.flatMap((x) => x.prayers).flatMap((p) => p.squares))
          if (q.days) q.days = setAt(keys.weekday[q.id]);
      return route.fulfill({ json: structure });
    });
  await page.goto(
    `${server}/liturgy/?day=weekday&overlay=days${at ? `&at=${at}&zoom=${zoom}` : ''}`,
  );
  await page.locator('html[data-loaded]').waitFor({ state: 'attached' });
  await page.waitForTimeout(1500);
  if (list) {
    const html = LISTS[list](keys.weekday[at], 'weekday');
    await page.evaluate((lines) => {
      const info = document.querySelector('#popup .overlay-info');
      const box = document.createElement('div');
      box.innerHTML = lines;
      info.replaceChildren(box);
    }, html);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
  await context.close();
}

await shot('legend-counts', {});
await shot('legend-sets', { sets: true });
await shot('popup-hover', { at: 'shacharit.622', list: 'hover' });
await shot('popup-services', { at: 'shacharit.622', list: 'services' });
await shot('popup-every', { at: 'shacharit.622', list: 'every' });
await shot('popup-one-place', { at: 'maariv.39', list: 'services' });
await shot('popup-services-phone', { at: 'shacharit.622', list: 'services', phone: true });
await shot('popup-tefillin', { at: 'shacharit.43', list: 'services' });
await browser.close();
