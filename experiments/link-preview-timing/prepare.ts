// Writes the files the timing Worker fetches, and cases.json, into files/.
// pnpm exec tsx --import ../../scripts/print/no-css.ts prepare.ts   (from this folder)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { squareCenter } from '@torahmap/engine';
import { brighten } from '@torahmap/utils';
import { TERM_PALETTE } from '@torahmap/kit/picks/palette.ts';
import { SEARCH_NON_MATCH_DIM } from '../../packages/shell/src/constants.ts';
import { normalizeHebrewForSearch } from '@torahmap/hebrew';
import { computeLayout, getLayoutBounds } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { DICTIONARY_FILES } from '@torahmap/tanakh/search/data.ts';
import { getDefaultColor } from '@torahmap/tanakh/baseColor.ts';
import { initBookData, readingOrder } from '@torahmap/tanakh/books.ts';
import { ECHOES_FILE, echoRun, echoesAt } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { DISTANCE_STEPS, distanceStep } from '@torahmap/tanakh/overlays/echoes/distance.ts';
import { H, SCALE, shardOf, W } from './draw.js';

const DATA = join(import.meta.dirname, '../../public/data');
const OUT = join(import.meta.dirname, 'files');
const read = (path: string) => JSON.parse(readFileSync(join(DATA, path), 'utf8'));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const structure = read(STRUCTURE_FILE);
initBookData(structure);
const { places, positions } = readingOrder();
const layout = computeLayout(structure);
const bounds = getLayoutBounds(layout);
const MARGIN = 12 * SCALE;
const zoom = Math.min((W - 2 * MARGIN) / bounds.width, (H - 2 * MARGIN) / bounds.height);
const left = (W - bounds.width * zoom) / 2;
const top = (H - bounds.height * zoom) / 2;

const pos = new Int16Array(2 * places.length);
const base = new Uint8Array((W + 1) * H); // color 0 is the background; each row starts with a filter byte
layout.forEach((item, i) => {
  const p = positions.get(item.id)!;
  const c = squareCenter(item);
  pos[2 * p] = Math.round(left + c.x * zoom);
  pos[2 * p + 1] = Math.round(top + c.y * zoom);
  const gray = brighten(getDefaultColor(i), SEARCH_NON_MATCH_DIM)[0];
  const half = Math.max(1, (item.size * zoom) / 2 - 0.4);
  for (let y = Math.round(top + c.y * zoom - half); y < top + c.y * zoom + half; y++)
    for (let x = Math.round(left + c.x * zoom - half); x < left + c.x * zoom + half; x++)
      if (x >= 0 && y >= 0 && x < W && y < H) base[y * (W + 1) + 1 + x] = Math.round(gray * 100);
});
writeFileSync(join(OUT, 'base.bin'), base);
writeFileSync(join(OUT, 'pos.bin'), Buffer.from(pos.buffer));

// Verses for each dictionary word, as differences between positions.
const lexemes: string[][] = read(DICTIONARY_FILES.lexicon).lexemes;
const verseLexemes: Record<string, number[]> = read(DICTIONARY_FILES.verseLexemes);
const versesOf: number[][] = lexemes.map(() => []);
for (const [id, list] of Object.entries(verseLexemes))
  for (const lexeme of new Set(list)) versesOf[lexeme].push(positions.get(id)!);
const shards = (name: string, entries: [string, unknown][]) => {
  const files: Record<string, unknown>[] = Array.from({ length: 256 }, () => ({}));
  for (const [key, value] of entries) files[shardOf(key)][key] = value;
  files.forEach((f, i) => writeFileSync(join(OUT, `${name}${i}.json`), JSON.stringify(f)));
};
shards(
  'verses',
  versesOf.map((list, i) => [
    String(i),
    list.sort((a, b) => a - b).map((v, k) => v - (k ? list[k - 1] : 0)),
  ]),
);
const forms: Record<string, number[]> = read(DICTIONARY_FILES.forms);
shards('forms', Object.entries(forms));

const echoes = read(ECHOES_FILE);
const arcs = (id: string, words: number) => {
  const f = positions.get(id)!;
  const run = echoRun(echoes, f, words).map(([a, b]) => [a, b, distanceStep(places[a], places[b])]);
  writeFileSync(join(OUT, `arcs-${id}-${words}.json`), JSON.stringify({ f, run }));
  console.log(id, words, 'words:', run.length, 'arcs,', echoesAt(echoes, f, words).length, 'own');
  return { arcs: `arcs-${id}-${words}.json` };
};

const lexeme = (id: string) => lexemes.findIndex((l) => l[0] === id && l[4] === 'heb');
const three = ['>LHJM/', 'JHWH/', '>L/'].map(lexeme);
const common = versesOf
  .map((l, i) => [l.length, i])
  .sort((a, b) => b[0] - a[0])
  .slice(0, TERM_PALETTE.length)
  .map(([, i]) => i);
console.log(
  'three:',
  three.map((i) => versesOf[i].length),
  'common:',
  common.map((i) => [lexemes[i][1], versesOf[i].length]),
);
const cases = {
  three: { words: three },
  threeSpelled: { spellings: ['אלהים', 'יהוה', 'אל'].map(normalizeHebrewForSearch) },
  common: { words: common },
  isaiah: arcs('Isaiah.36.1', 5),
  numbers: arcs('Numbers.7.45', 5),
  numbersCap: { ...arcs('Numbers.7.45', 5), cap: 200 },
  ezekiel: arcs('Ezekiel.12.28', 4),
};
writeFileSync(
  join(import.meta.dirname, 'cases.json'),
  JSON.stringify({
    cases,
    termColors: TERM_PALETTE.map((c: unknown) =>
      Array.isArray(c) ? c : (c as { color: number[] }).color,
    ),
    stepColors: DISTANCE_STEPS.map(({ color }) => color),
  }),
);
