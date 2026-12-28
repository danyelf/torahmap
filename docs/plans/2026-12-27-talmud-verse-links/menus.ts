// How long the popup's line and its menus get, and the size of the file behind them.
// Run: node menus.ts

import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(`../../../public/data/talmud/${path}`, import.meta.url), 'utf8'));

/** For each verse, the segments citing it, by the tractate's number. */
const verses: Record<string, Record<number, string[]>> = {};
const { tractates } = read('structure.json');
tractates.forEach(({ name, amudim }: any, t: number) => {
  const text = read(`texts/${name}.json`);
  amudim.forEach(({ daf, amud, segmentCount }: any, ai: number) => {
    for (let si = 0; si < segmentCount; si++) {
      const here = [text.citations, text.englishCitations].flatMap((by) => by[ai]?.[si] ?? []);
      for (const verse of new Set<string>(here.map((c) => c.verse))) {
        ((verses[verse] ??= {})[t] ??= []).push(`${daf}${amud}.${si + 1}`);
      }
    }
  });
});

const menus = Object.entries(verses).flatMap(([verse, by]) =>
  Object.entries(by).map(([t, places]) => ({
    verse,
    tractate: tractates[+t].name,
    n: places.length,
  })),
);
const lengths = menus.map((m) => m.n).sort((a, b) => a - b);
console.log(
  'Tractates named:',
  menus.length,
  'with one passage:',
  lengths.filter((n) => n === 1).length,
);
console.log('Menus over 10 passages:', lengths.filter((n) => n > 10).length);
console.log('Longest:', menus.sort((a, b) => b.n - a.n).slice(0, 5));
const named = Object.values(verses)
  .map((by) => Object.keys(by).length)
  .sort((a, b) => a - b);
console.log(
  'Tractates a verse: over 4:',
  named.filter((n) => n > 4).length,
  'max',
  named.at(-1),
  'of',
  named.length,
);
const file = JSON.stringify({ tractates: tractates.map((t: any) => t.name), verses });
console.log('File:', file.length, 'bytes,', gzipSync(file).length, 'gzipped');
