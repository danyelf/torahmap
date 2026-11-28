/** The famous parallels Echoes should find, and how many of each side's verses find the other. */

import type { readBooks } from './generate.ts';

type Range = [book: string, from: number, to: number];
const samuelKings: Range[] = ['I Samuel', 'II Samuel', 'I Kings', 'II Kings'].map((b) => [
  b,
  1,
  99,
]);
const chronicles: Range[] = ['I Chronicles', 'II Chronicles'].map((b) => [b, 1, 99]);
const parallels: [label: string, from: Range[], to: Range[]][] = [
  ['Ps 14>53', [['Psalms', 14, 14]], [['Psalms', 53, 53]]],
  ['Ps 60>108', [['Psalms', 60, 60]], [['Psalms', 108, 108]]],
  [
    'Ps 108>60,57',
    [['Psalms', 108, 108]],
    [
      ['Psalms', 60, 60],
      ['Psalms', 57, 57],
    ],
  ],
  ['Ex 25-31>35-40', [['Exodus', 25, 31]], [['Exodus', 35, 40]]],
  ['Ex 35-40>25-31', [['Exodus', 35, 40]], [['Exodus', 25, 31]]],
  ['2 Sam 22>Ps 18', [['II Samuel', 22, 22]], [['Psalms', 18, 18]]],
  ['Isa 36-39>2 Ki 18-20', [['Isaiah', 36, 39]], [['II Kings', 18, 20]]],
  ['Num 7>7', [['Numbers', 7, 7]], [['Numbers', 7, 7]]],
  ['Chr>Sam/Ki', chronicles, samuelKings],
  ['Sam/Ki>Chr', samuelKings, chronicles],
];

/** For each parallel, "label hit/total" at `minWords` or more words. */
export function checklist(
  echoes: [other: number, words: number][][],
  { books, refs }: ReturnType<typeof readBooks>,
  minWords: number,
): string[] {
  const where = books.flatMap(({ name }, b) =>
    refs[b].map(([chapter]) => ({ book: name, chapter: Number(chapter) })),
  );
  const inside = (p: number, [book, from, to]: Range) =>
    where[p].book === book && where[p].chapter >= from && where[p].chapter <= to;
  return parallels.map(([label, from, to]) => {
    let total = 0;
    let hit = 0;
    echoes.forEach((others, p) => {
      if (!from.some((r) => inside(p, r))) return;
      total++;
      if (others.some(([o, w]) => w >= minWords && to.some((r) => inside(o, r)))) hit++;
    });
    return `${label} ${hit}/${total}`;
  });
}
