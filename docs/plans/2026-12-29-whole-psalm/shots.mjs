// Throwaway: the pictures for #889. Needs the dev server of this branch.
//   node docs/plans/2026-12-29-whole-psalm/shots.mjs http://localhost:5173
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = process.argv[2];
const OUT = fileURLToPath(new URL('.', import.meta.url));
mkdirSync(OUT, { recursive: true });

const VERSIONS = [
  ['', 'Today', 'First line, a small line about every 25 words, last line'],
  ['a', 'A', 'Name, first line, …, last line'],
  ['b', 'B (suggested in the issue)', 'As A, with the number of verses'],
  ['c', 'C', 'As A, with a taller gap round … for a longer psalm'],
  ['d', 'D (mine)', 'As A, with a column of dots, one per verse less two'],
];
const DESKTOP = { width: 1440, height: 900 };

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});

async function open(context, form, at, pos) {
  const page = context.page ?? (context.page = await context.newPage());
  page.removeAllListeners('pageerror');
  page.on('pageerror', (error) => {
    throw error;
  });
  const query = new URLSearchParams({ at: String(at) });
  if (form) query.set('psalm', form);
  if (pos !== undefined) query.set('pos', String(pos));
  await page.goto(`${BASE}/siddur/?${query}`);
  await page.waitForSelector('html[data-loaded]', { state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return page;
}

const uri = (png) => `data:image/png;base64,${png.toString('base64')}`;

/** The column and what is round it, on a desktop. */
async function columnShot(page) {
  const { x, y } = await page.evaluate(() => {
    const column = document.querySelector('.column');
    const px = (name) => parseFloat(column.style.getPropertyValue(name));
    return {
      x: parseFloat(document.querySelector('.column-space').style.left),
      y: (px('--top') + px('--bottom')) / 2,
    };
  });
  return page.screenshot({ clip: { x: x - 285, y: y - 175, width: 570, height: 350 } });
}

const sheetContext = await browser.newContext({ deviceScaleFactor: 2 });
const sheetPage = await sheetContext.newPage();

/** A grid with a heading over each column and, where given, a label left of each row. */
async function sheet(name, title, columns, rows, cellWidth) {
  const side = rows.some(({ label }) => label) ? 120 : 0;
  const width = side + columns.length * (cellWidth + 12) + 40;
  await sheetPage.setViewportSize({ width, height: 200 });
  await sheetPage.setContent(`<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: 20px; background: #2a2a2e; color: #eee; font: 14px/1.35 system-ui; }
    h1 { font-size: 19px; margin: 0 0 14px; }
    .grid { display: grid; grid-template-columns: ${side ? `${side}px ` : ''}repeat(${columns.length}, ${cellWidth}px); gap: 8px 12px; align-items: start; }
    .head b { display: block; font-size: 17px; }
    .head span, .cap { color: #bbb; font-size: 13px; }
    img { display: block; width: ${cellWidth}px; outline: 1px solid #555; }
    .label { font-weight: 600; padding-top: 6px; }
  </style><h1>${title}</h1><div class="grid">
    ${side ? '<div></div>' : ''}
    ${columns.map(([head, note]) => `<div class="head"><b>${head}</b><span>${note}</span></div>`).join('')}
    ${rows
      .map(
        ({ label, cells }) =>
          (side ? `<div class="label">${label}</div>` : '') +
          cells
            .map(
              ({ png, caption }) =>
                `<figure style="margin:0"><img src="${uri(png)}"><div class="cap">${caption ?? ''}</div></figure>`,
            )
            .join(''),
      )
      .join('')}
  </div>`);
  await sheetPage.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  console.log(`${OUT}${name}.png`);
}

const heads = VERSIONS.map(([, head, note]) => [head, note]);
const desktop = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 2 });
const mockAt = (page, stop) => page.evaluate((s) => window.__mock(s), stop);

/** The column at each of `moments` of one stop, a column of the sheet for each version. */
async function momentsSheet(name, title, stop, moments) {
  const rows = moments.map(([key, label]) => ({ key, label, cells: [] }));
  for (const [form] of VERSIONS) {
    const mock = await mockAt(await open(desktop, form, stop), stop);
    for (const { key, cells } of rows) {
      const page = await open(desktop, form, stop, mock[key]);
      cells.push({ png: await columnShot(page) });
    }
  }
  await sheet(name, title, heads, rows, 500);
}

await momentsSheet('1-psalm-136', 'Psalm 136 (stop 109), at three moments of playing', 109, [
  ['first', 'On the first line'],
  ['half', 'Half way to the last line'],
  ['end', 'On the last line, before the map moves on'],
]);
await momentsSheet('2-psalm-93', 'Psalm 93, 5 verses (stop 112)', 112, [
  ['first', 'On the first line'],
  ['half', 'Half way to the last line'],
  ['end', 'On the last line'],
]);

// One whole screen, for where the column sits.
{
  const rows = [{ cells: [] }, { cells: [] }];
  for (const [i, [form]] of [VERSIONS[0], VERSIONS[2]].entries()) {
    const page = await open(desktop, form, 109);
    rows[0].cells[i] = { png: await page.screenshot() };
  }
  await sheet(
    '0-whole-screen',
    'Stop 109 on a 1440 × 900 window',
    [heads[0], heads[2]],
    [rows[0]],
    900,
  );
}

// The run of psalms: real screens one after another through Psalms 149 and 150.
{
  const moments = [
    ['Psalm 148, last line', 133, 'end'],
    ['Map and words moving on', 133, 'hop'],
    ['Psalm 149, first line', 134, 'first'],
    ['Psalm 149, last line', 134, 'end'],
    ['Psalm 150, first line', 135, 'first'],
    ['Psalm 150, last line', 135, 'end'],
  ];
  const rows = [];
  for (const [form, head] of VERSIONS) {
    const cells = [];
    for (const [, stop, key] of moments) {
      const mock = await mockAt(await open(desktop, form, stop), stop);
      const pos = key === 'hop' ? mock.end + 0.78 * (stop + 1 - mock.end) : mock[key];
      cells.push({ png: await columnShot(await open(desktop, form, stop, pos)) });
    }
    rows.push({ label: head, cells });
  }
  await sheet(
    '3-run-screens',
    'Scrolling from Psalm 148 into 150: the screen, one moment after another (left to right)',
    moments.map(([caption]) => [caption, '']),
    rows,
    440,
  );
}

/** The column's own rows from the start of one stop to the end of another, unrolled. */
async function strip(form, from, to) {
  const page = await open(desktop, form, from);
  const first = (await mockAt(page, from)).rows[0];
  const last = (await mockAt(page, to)).rows.at(-1);
  await page.evaluate(
    ([first, last]) => {
      const roll = document.querySelector('.column-roll');
      const width = roll.getBoundingClientRect().width;
      const font = getComputedStyle(roll).font;
      const copy = roll.cloneNode(true);
      const rows = [...copy.querySelectorAll('.column-row')];
      const start = rows[first - 1]?.matches('.column-psalm') ? rows[first - 1] : rows[first];
      const all = [...copy.children];
      const keep = all.slice(all.indexOf(start), all.indexOf(rows[last]) + 1);
      copy.replaceChildren(...keep);
      copy.querySelectorAll('.said').forEach((word) => word.classList.remove('said'));
      // Rows measured too wide for the column already carry their smaller size.
      Object.assign(copy.style, {
        position: 'absolute',
        left: '0',
        top: '0',
        width: `${Math.min(width, 450)}px`,
        font,
        transform: 'none',
        background: '#121212',
        padding: '8px 0',
        zIndex: 100,
      });
      copy.id = 'strip';
      document.body.append(copy);
      document.body.style.overflow = 'visible';
    },
    [first, last],
  );
  const height = await page.evaluate(() => document.getElementById('strip').offsetHeight);
  await page.setViewportSize({ width: DESKTOP.width, height: DESKTOP.height });
  // A window tall enough to hold it, without the page laying the column out again.
  const png = await page
    .locator('#strip')
    .screenshot({ animations: 'disabled' })
    .catch((error) => {
      throw new Error(`strip of ${height}px: ${error.message}`);
    });
  return png;
}

for (const [name, title, from, to] of [
  [
    '4-run-146-150',
    'Psalms 146–150 (stops 131–135): all the rows the column rolls through',
    131,
    135,
  ],
  [
    '5-run-19-93',
    'Psalms 19, 34, 90, 91, 135, 136, 33, 92, 93 (stops 104–112): all the rows the column rolls through',
    104,
    112,
  ],
]) {
  const cells = [];
  for (const [form] of VERSIONS) cells.push({ png: await strip(form, from, to) });
  await sheet(name, title, heads, [{ cells }], 320);
}

// Headings, and Ashrei.
{
  const rows = [];
  for (const [label, stop] of [
    ['Psalm 19: a heading', 104],
    ['Psalm 92: a heading', 111],
    ['Psalm 34: a heading', 105],
    ['Ashrei', 129],
  ]) {
    const cells = [];
    for (const form of ['', 'b']) {
      const mock = await mockAt(await open(desktop, form, stop), stop);
      cells.push({ png: await columnShot(await open(desktop, form, stop, mock.first)) });
    }
    rows.push({ label, cells });
  }
  await sheet(
    '6-headings-ashrei',
    'First lines: headings and Ashrei',
    [heads[0], heads[2]],
    rows,
    570,
  );
}

// The smallest window that shows the column.
{
  const small = await browser.newContext({
    viewport: { width: 1000, height: 600 },
    deviceScaleFactor: 2,
  });
  const cells = [];
  for (const [form] of VERSIONS)
    cells.push({ png: await columnShot(await open(small, form, 109)) });
  await sheet(
    '7-smallest-window',
    'Stop 109 on a 1000 × 600 window, the smallest with the column',
    heads,
    [{ cells }],
    450,
  );
}

// A phone, sideways and upright.
{
  const rows = [];
  for (const [label, width, height] of [
    ['Sideways', 844, 390],
    ['Upright', 390, 844],
  ]) {
    const phone = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const cells = [];
    for (const [form] of VERSIONS) {
      const page = await open(phone, form, 109);
      const column = await page.evaluate(
        () => getComputedStyle(document.querySelector('.column')).display,
      );
      cells.push({ png: await page.screenshot(), caption: `column: ${column}` });
    }
    const same = cells.every(({ png }) => png.equals(cells[0].png));
    console.log(`phone ${label}: all versions identical: ${same}`);
    rows.push({ label, cells });
  }
  await sheet(
    '8-phone-psalm-136',
    'Psalm 136 (stop 109) on a phone: there is no column of words, so every version looks the same',
    heads,
    rows,
    420,
  );
}

// How far the column rolls over each psalm, and in what time.
{
  const table = {};
  for (const [form, head] of VERSIONS) {
    for (const stop of [
      84, 104, 105, 106, 107, 108, 109, 110, 111, 112, 129, 131, 132, 133, 134, 135, 253, 257,
    ]) {
      const page = await open(desktop, form, stop);
      const { legs, rows } = await mockAt(page, stop);
      const px = await page.evaluate(
        ([first, last]) => {
          const all = document.querySelectorAll('.column-row');
          const middle = (row) => row.offsetTop + row.offsetHeight / 2;
          return Math.round(middle(all[last]) - middle(all[first]));
        },
        [rows[0], rows.at(-1)],
      );
      const roll = legs.length > 1 ? legs[0].ms - legs[0].ownMs / 2 : 0;
      (table[stop] ??= {})[head[0]] = `${px}px`;
      table[stop].rollMs = Math.round(roll);
      table[stop].legMs = legs.map(({ ms }) => Math.round(ms)).join('+');
    }
  }
  console.table(table);
}

await browser.close();
