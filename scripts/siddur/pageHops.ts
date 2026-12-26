// The service's stops and hops where the page draws them, for the reports.

import { readFileSync } from 'node:fs';
import { MAP_BACKGROUND, squareCenter } from '@torahmap/engine';
import { hopPointers } from '@torahmap/siddur/hops.ts';
import { SERVICE_FILE, stopsOf, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { initBookData } from '@torahmap/tanakh/books.ts';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE, structureFrom } from '@torahmap/tanakh/verseTexts.ts';

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const data = structureFrom(new Map([[STRUCTURE_FILE, read(STRUCTURE_FILE)]]));
initBookData(data);
export const items = computeLayout(data, console.error);
const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));

export const stops = stopsOf(read(SERVICE_FILE('shabbat-morning')) as ServiceFile);
export const pointers = hopPointers(
  stops,
  (verse) => centers.get(verse)!,
  () => MAP_BACKGROUND,
);
