// How long the next verse takes to light, and how far off the tip is when it starts, for each share
// of a hop, on the page's own pace. Run with: node scripts/siddur/light-numbers.ts

import { readFileSync } from 'node:fs';
import { cubicsLength, squareCenter } from '@torahmap/engine';
import { hopPointers, stepOf, stopsOf } from '@torahmap/siddur/hops.ts';
import { smoothPace } from '@torahmap/siddur/pace.ts';
import { smoothHops } from '@torahmap/siddur/spline.ts';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';
import { initBookData } from '@torahmap/tanakh/books.ts';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE, structureFrom } from '@torahmap/tanakh/verseTexts.ts';

/** About the zoom that fits the whole map on a desktop. */
const ZOOM = 0.25;

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const stops = stopsOf(read(SERVICE_FILE('shabbat-morning')) as ServiceFile);
const data = structureFrom(new Map([[STRUCTURE_FILE, read(STRUCTURE_FILE)]]));
initBookData(data);
const centers = new Map(
  computeLayout(data, console.error).map((item) => [item.id, squareCenter(item)]),
);
const hops = hopPointers(
  stops,
  (verse) => centers.get(verse)!,
  () => [1, 1, 1],
);
const lengths = smoothHops(hops, ZOOM).map((hop) => cubicsLength(hop));
const hopMs = hops.map((hop) => stepOf(hop).ms);
const pace = smoothPace(lengths, hopMs);

const STEPS = 2000;
for (const share of [0.1, 0.2, 0.3, 0.4, 1]) {
  const times = lengths.map((_, k) => {
    let i = STEPS;
    while (i > 0 && pace(k + (i - 1) / STEPS) >= k + 1 - share) i--;
    return (1 - i / STEPS) * hopMs[k];
  });
  const off = lengths.map((length) => length * share * ZOOM);
  const at = (values: number[], q: number) =>
    Math.round([...values].sort((a, b) => a - b)[Math.round(q * (values.length - 1))]);
  const spread = (values: number[]) => [0, 0.1, 0.5, 0.9, 1].map((q) => at(values, q)).join(' / ');
  console.log(
    `${share}: ms ${spread(times)}; px off ${spread(off)} (least, 10%, middle, 90%, most)`,
  );
}
