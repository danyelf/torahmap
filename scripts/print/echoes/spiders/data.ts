// The verse squares and their echoes, for the spider sketches. Each echo carries its step of
// distance (same chapter, same book, same section, another section).

import { readFileSync } from 'node:fs';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { initBookData, readingOrder } from '@torahmap/tanakh/books.ts';
import { ECHOES_FILE, echoesAt, type EchoesFile } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { DISTANCE_STEPS, distanceStep } from '@torahmap/tanakh/overlays/echoes/distance.ts';
import { loadStructure } from '../../views.ts';

export interface SpiderVerse {
  x: number;
  y: number;
  book: string;
  chapter: number;
  verse: number;
  /** Index of the other verse, words shared, step of distance. */
  links: [other: number, words: number, step: number][];
}

export function spiderData(words: number): { verses: SpiderVerse[]; steps: number[][] } {
  const structure = loadStructure();
  initBookData(structure);
  const items = computeLayout(structure);
  const { places, positions } = readingOrder();
  const echoes: EchoesFile = JSON.parse(readFileSync(`public/data/${ECHOES_FILE}`, 'utf8'));
  const index = new Map(items.map((v, i) => [v.id, i]));
  const verses = items.map((v): SpiderVerse => {
    const position = positions.get(v.id);
    const links =
      position === undefined
        ? []
        : echoesAt(echoes, position, words).map(([other, shared]): SpiderVerse['links'][number] => [
            index.get(places[other].id)!,
            shared,
            distanceStep(places[position], places[other]),
          ]);
    const { x, y, size, book, chapter, verse } = v;
    return { x: x + size / 2, y: y + size / 2, book, chapter, verse, links };
  });
  const steps = DISTANCE_STEPS.map((s) => s.color.map((c) => Math.round(c * 255)));
  return { verses, steps };
}
