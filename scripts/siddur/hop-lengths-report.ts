// How long the siddur's hops are on the map and in the text, and what three hop times make of the
// service: the numbers behind the hop times, and their picture.
// Run with: node scripts/siddur/hop-lengths-report.ts [picture.png]

import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { MAP_BACKGROUND, squareCenter } from '@torahmap/engine';
import { parseVerseId, verseRef } from '@torahmap/link/tanakh';
import { HOP_STEPS, hopLength, hopPointers, stepOf, stopsOf } from '@torahmap/siddur/hops.ts';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';
import { initBookData } from '@torahmap/tanakh/books.ts';
import { computeLayout, getLayoutBounds } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE, structureFrom } from '@torahmap/tanakh/verseTexts.ts';

/** One time for every hop, to compare the steps with. */
const EVEN_MS = 800;
const COLORS = { near: '#257de0', middle: '#f47230', far: '#00b894' };
// Numbers 28:3-8 and the hops after it: a run of near hops, then all three kinds.
const EXCERPT = { from: 57, to: 74 };

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const service = read(SERVICE_FILE('shabbat-morning')) as ServiceFile;
const data = structureFrom(new Map([[STRUCTURE_FILE, read(STRUCTURE_FILE)]]));
initBookData(data);
const items = computeLayout(data, console.error);
const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));

const stops = stopsOf(service);
const verseOf = (stop: number) => parseVerseId(stops[stop].place.verses[0])!;
const pointers = hopPointers(
  stops,
  (verse) => centers.get(verse)!,
  () => MAP_BACKGROUND,
);
const hops = pointers.map((hop, k) => {
  const [from, to] = [verseOf(k), verseOf(k + 1)];
  let text = 'another book';
  if (from.book === to.book) text = from.chapter === to.chapter ? 'same chapter' : 'same book';
  return { length: hopLength(hop), text, step: stepOf(hop) };
});

const minutes = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
const total = hops.reduce((sum, hop) => sum + hop.step.ms, 0);
const countOf = (step: (typeof HOP_STEPS)[number]) =>
  hops.filter((hop) => hop.step === step).length;

for (const step of HOP_STEPS) {
  const of = (text: string) => hops.filter((h) => h.step === step && h.text === text).length;
  const texts = ['same chapter', 'same book', 'another book'].map((t) => `${t} ${of(t)}`);
  console.log(`${step.name} (${step.ms} ms): ${countOf(step)} hops; ${texts.join(', ')}`);
}
console.log(
  `${hops.length} hops: ${minutes(hops.length * EVEN_MS)} at one time, ${minutes(total)} in steps`,
);

const out = process.argv[2];
if (out) {
  const [LEFT, WIDTH] = [40, 920];
  const text = (x: number, y: number, words: string, more = '') =>
    `<text x="${x}" y="${y}" ${more}>${words}</text>`;

  // The lengths, on a log scale, stacked by step.
  const BINS_PER_TEN = 8;
  const binOf = (length: number) => Math.floor(Math.log10(Math.max(1, length)) * BINS_PER_TEN);
  const BINS = Math.ceil(Math.log10(4000) * BINS_PER_TEN);
  const xOf = (length: number) => LEFT + (Math.log10(length) * BINS_PER_TEN * WIDTH) / BINS;
  const [BASE, PER_HOP] = [270, 3.6];
  const columns = Array.from({ length: BINS }, (_, bin) => {
    let y = BASE;
    return HOP_STEPS.map((step) => {
      const n = hops.filter((h) => binOf(h.length) === bin && h.step === step).length;
      if (n === 0) return '';
      const height = n * PER_HOP;
      y -= height;
      const x = LEFT + (bin * WIDTH) / BINS;
      return `<rect x="${x + 4}" y="${y}" width="${Math.min(24, WIDTH / BINS - 8)}" height="${height - 1}" rx="2" fill="${COLORS[step.name]}"/>`;
    }).join('');
  }).join('');
  const ticks = [1, 10, 100, 1000]
    .map((t) => text(xOf(t), BASE + 18, t.toLocaleString('en'), 'text-anchor="middle"'))
    .join('');
  const cuts = HOP_STEPS.slice(0, -1)
    .map(({ below }) => {
      const x = xOf(below);
      const line = `<path d="M${x} 100V${BASE}" stroke="#666" stroke-width="1.5" stroke-dasharray="6 4"/>`;
      return line + text(x + 6, 110, `${below}`);
    })
    .join('');
  const legend = HOP_STEPS.map((step, i) => {
    const x = LEFT + i * 300;
    const words = `${step.name}: ${step.ms / 1000} s, ${countOf(step)} hops`;
    return `<rect x="${x}" y="56" width="12" height="12" rx="3" fill="${COLORS[step.name]}"/>${text(x + 18, 67, words, 'class="ink"')}`;
  }).join('');

  // The excerpt, each hop as wide as its time.
  const excerpt = hops.slice(EXCERPT.from, EXCERPT.to);
  const span = Math.max(
    excerpt.length * EVEN_MS,
    excerpt.reduce((sum, hop) => sum + hop.step.ms, 0),
  );
  const strip = (y: number, name: string, msOf: (hop: (typeof hops)[number]) => number) => {
    let at = 0;
    const bars = excerpt.map((hop) => {
      const x = LEFT + (at * WIDTH) / span;
      at += msOf(hop);
      const width = (msOf(hop) * WIDTH) / span - 2;
      return `<rect x="${x}" y="${y}" width="${width}" height="22" rx="3" fill="${COLORS[hop.step.name]}"/>`;
    });
    return text(LEFT, y - 8, `${name}: ${(at / 1000).toFixed(1)} s`, 'class="ink"') + bars.join('');
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="480" font-family="system-ui" font-size="13" fill="#666">
    <style>.ink { fill: #191919 } .title { fill: #191919; font-size: 16px; font-weight: 600 }</style>
    <rect width="1000" height="480" fill="#fff"/>
    ${text(LEFT, 34, `How far the ${hops.length} hops go on the map, and the time for each`, 'class="title"')}
    ${legend}${columns}${cuts}
    <path d="M${LEFT} ${BASE}H${LEFT + WIDTH}" stroke="#ddd"/>${ticks}
    ${text(LEFT + WIDTH, BASE + 36, `hop length in map units, log scale; a verse’s square is ${items[0].size} wide, the map ${Math.round(getLayoutBounds(items).width).toLocaleString('en')}`, 'text-anchor="end"')}
    ${text(LEFT, 344, `${excerpt.length} hops from ${verseRef(verseOf(EXCERPT.from))}, each as wide as its time`, 'class="title"')}
    ${strip(378, 'One time for all', () => EVEN_MS)}
    ${strip(434, 'By distance', (hop) => hop.step.ms)}
  </svg>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1000, height: 480 },
    deviceScaleFactor: 2,
  });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
}
