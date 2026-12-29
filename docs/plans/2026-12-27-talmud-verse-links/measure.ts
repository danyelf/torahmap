// How the Talmud map's own citations compare with References' Talmud count, verse by verse, and
// how long the popup's list of passages would be. Run: node measure.ts

import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const DATA = new URL('../../../public/data/', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, DATA), 'utf8'));

interface Citation {
  start: number;
  end: number;
  verse: string;
  reference?: string;
}
type ByPlace = Record<string, Record<string, Citation[]>>;

const { tractates } = read('talmud/structure.json');
const files = readdirSync(new URL('talmud/texts/', DATA));
console.log(`${files.length} tractate files, ${tractates.length} tractates`);

/** Each verse's segments, in the Talmud's order, by which language's text names it. */
const hebrew = new Map<string, Set<string>>();
const english = new Map<string, Set<string>>();
const either = new Map<string, Set<string>>();
const order: string[] = [];
const add = (to: Map<string, Set<string>>, verse: string, id: string) =>
  to.set(verse, (to.get(verse) ?? new Set()).add(id));

for (const t of tractates) {
  const text = read(`talmud/texts/${t.name}.json`);
  t.amudim.forEach((a: { daf: number; amud: string; segmentCount: number }, ai: number) => {
    for (let si = 0; si < a.segmentCount; si++) {
      const id = `${t.name}.${a.daf}${a.amud}.${si + 1}`;
      order.push(id);
      for (const [map, by] of [
        [hebrew, text.citations],
        [english, text.englishCitations],
      ] as [Map<string, Set<string>>, ByPlace][]) {
        for (const c of by[ai]?.[si] ?? []) {
          add(map, c.verse, id);
          add(either, c.verse, id);
        }
      }
    }
  });
}

const sefaria = new Map<string, number>();
const shipped = new Set<string>();
for (const [book, chapters] of Object.entries<any>(read('overlays/commentary/counts.json'))) {
  for (const [chapter, verses] of Object.entries<any>(chapters)) {
    for (const [verse, entry] of Object.entries<any>(verses)) {
      const id = `${book.replace(/ /g, '.')}.${chapter}.${verse}`;
      shipped.add(id);
      const count = entry.categories?.Talmud ?? 0;
      if (count) sefaria.set(id, count);
    }
  }
}

const sum = (ns: Iterable<number>) => [...ns].reduce((a, b) => a + b, 0);
const pairs = (m: Map<string, Set<string>>) => sum([...m.values()].map((s) => s.size));
const quantile = (ns: number[], q: number) =>
  ns.toSorted((a, b) => a - b)[Math.floor(q * ns.length)];

console.log('Verses / verse-segment pairs');
console.log('  Hebrew   ', hebrew.size, pairs(hebrew));
console.log('  English  ', english.size, pairs(english));
console.log('  either   ', either.size, pairs(either));
console.log('  References (Talmud)', sefaria.size, sum(sefaria.values()));
console.log(
  '  verses in no counts entry',
  [...either.keys()].filter((v) => !shipped.has(v)).length,
);

const all = new Set([...either.keys(), ...sefaria.keys()]);
let equal = 0;
let more = 0;
let fewer = 0;
let onlyOurs = 0;
let onlyTheirs = 0;
for (const v of all) {
  const a = either.get(v)?.size ?? 0;
  const b = sefaria.get(v) ?? 0;
  if (a === b) equal++;
  else if (!b) onlyOurs++;
  else if (!a) onlyTheirs++;
  else if (a > b) more++;
  else fewer++;
}
console.log({ equal, more, fewer, onlyOurs, onlyTheirs });

const sizes = [...either.values()].map((s) => s.size);
console.log(
  'Passages per verse: median',
  quantile(sizes, 0.5),
  '90%',
  quantile(sizes, 0.9),
  '99%',
  quantile(sizes, 0.99),
  'max',
  Math.max(...sizes),
);
for (const n of [1, 3, 5, 10]) {
  console.log(`  at most ${n}:`, sizes.filter((s) => s <= n).length);
}
const tractatesOf = [...either.values()].map(
  (s) => new Set([...s].map((id) => id.split('.')[0])).size,
);
console.log(
  'Tractates per verse: 90%',
  quantile(tractatesOf, 0.9),
  '99%',
  quantile(tractatesOf, 0.99),
  'max',
  Math.max(...tractatesOf),
);
console.log(
  'Most cited:',
  [...either]
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 6)
    .map(([v, s]) => `${v} ${s.size} (References ${sefaria.get(v) ?? 0})`),
);

const file = JSON.stringify(Object.fromEntries([...either].map(([v, s]) => [v, [...s]])));
console.log('File:', file.length, 'bytes,', gzipSync(file).length, 'gzipped');
for (const v of [
  'Genesis.1.1',
  'Exodus.19.11',
  'Leviticus.19.18',
  'Deuteronomy.6.4',
  'Psalms.84.5',
]) {
  console.log(v, 'References', sefaria.get(v) ?? 0, [...(either.get(v) ?? [])].join(', '));
}
