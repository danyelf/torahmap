// Writes text.json, the service's whole text with each stop's words found in it, for the sketches
// beside this file, and prints how much text there is for each hop. Throwaway: the page's data
// would come from scripts/siddur/generate.ts.
// Run with: node docs/plans/2026-12-27-siddur-scroll/text.ts <folder for text.json>

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';
import { readSections } from '../../../scripts/siddur/sections.ts';
import { wordsOf } from '../../../scripts/siddur/words.ts';

export interface Line {
  part: number;
  section: string;
  words: string[];
  /** The stops of the service said in this line: where each one's words are. */
  stops: { stop: number; at: number; marked: number[] }[];
}

const ROOT = new URL('../../../', import.meta.url);
const read = (path: string) => readFile(new URL(path, ROOT), 'utf-8');
const [out] = process.argv.slice(2);

const { sections, leftOut } = readSections(await read('scripts/siddur/sections.txt'));
const siddur = JSON.parse(await read('data/siddur/siddur-daat.json')).text.Shabbat;
const file: ServiceFile = JSON.parse(await read(`public/data/${SERVICE_FILE('shabbat-morning')}`));

const text: Line[] = sections
  .filter(({ kept }) => kept)
  .flatMap(({ name, part, block }) => {
    const node: unknown = name.split(', ').reduce((node, key) => node?.[key], siddur);
    if (!Array.isArray(node))
      console.log(`No lines in ${name}: ${JSON.stringify(node)?.slice(0, 80)}`);
    const said: unknown[] = Array.isArray(node) ? node : [];
    const lines = said
      .map((line, i) => ({ words: wordsOf(line), left: leftOut.has(`${name} ${i + 1}`) }))
      .filter(({ words, left }) => words.length > 0 && !left)
      .map(({ words }) => words);
    const section = name.split(', ').at(-1)!;
    return (block ? [lines.flat()] : lines).map((words) => ({ part, section, words, stops: [] }));
  });

/** Where `some` stands in `words`, in a row; -1 where it does not. */
const find = (words: string[], some: string[]) =>
  words.findIndex((_, i) => some.every((word, j) => words[i + j] === word));

let from = 0;
let stop = 0;
for (const line of file.lines) {
  const holds = (l: Line) =>
    l.section === line.section && line.places.every(({ words }) => find(l.words, words) >= 0);
  const i = text.findIndex((l, k) => k >= from && holds(l));
  if (i < 0) throw new Error(`No text for ${line.section}, stop ${stop}`);
  for (const { words, marked } of line.places) {
    const start = find(text[i].words, words);
    const at = start + (marked[0] ?? 0);
    text[i].stops.push({ stop: stop++, at, marked: marked.map((m) => start + m) });
  }
  from = i + 1;
}
await writeFile(join(out, 'text.json'), JSON.stringify(text));

// How many words pass between one stop and the next.
let before = 0;
const places = text.flatMap((line) => {
  const here = line.stops.map(({ at }) => before + at);
  before += line.words.length;
  return here;
});
const gaps = places.slice(1).map((at, i) => at - places[i]);
const sorted = [...gaps].sort((a, b) => a - b);
const share = (p: number) => sorted[Math.floor(p * (sorted.length - 1))];
console.log(
  `${before} words, ${text.length} lines, ${text.filter((l) => l.stops.length).length} with a stop`,
);
console.log(
  `words between stops: median ${share(0.5)}, 90th ${share(0.9)}, 99th ${share(0.99)}, most ${share(1)}`,
);
console.log(
  `negative gaps (said before the stop they follow): ${gaps.filter((g) => g < 0).length}`,
);
