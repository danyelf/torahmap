/**
 * How many echo pairs the Tanakh holds for each length of run, what the file weighs, and which
 * famous parallels they find.
 *
 * Run with: npx tsx scripts/overlays/echoes/report.ts
 */

import { gzipSync } from 'node:zlib';
import { buildEchoesFile, readBooks } from './generate.ts';
import { echoesAnywhere } from './echoes.ts';
import { checklist } from './checklist.ts';

const read = readBooks();
const { books, refs } = read;

const where: { book: string; chapter: number }[] = books.flatMap(({ name }, b) =>
  refs[b].map(([chapter]) => ({ book: name, chapter: Number(chapter) })),
);

const echoes = echoesAnywhere(books);
for (const minWords of [5, 6, 8]) {
  const pairs = echoes.reduce(
    (n, others, a) => n + others.filter(([b, words]) => a < b && words >= minWords).length,
    0,
  );
  const most = Math.max(...echoes.map((o) => o.filter(([, w]) => w >= minWords).length));
  console.log(`  ${minWords}+ words: ${pairs} pairs, most echoes on one verse ${most}`);
  console.log(`    ${checklist(echoes, read, minWords).join(' | ')}`);
}

const json = JSON.stringify(buildEchoesFile(echoes));
console.log(
  `\nFile: ${(json.length / 1024).toFixed(0)} KB, ${(gzipSync(json).length / 1024).toFixed(0)} KB gzipped`,
);
let betweenBooks = 0;
let pairs = 0;
const bookPairs = new Map<string, number>();
echoes.forEach((others, a) =>
  others.forEach(([b, words]) => {
    if (a >= b || words < 5) return;
    pairs++;
    if (where[a].book === where[b].book) return;
    betweenBooks++;
    const key = [where[a].book, where[b].book].sort().join(' / ');
    bookPairs.set(key, (bookPairs.get(key) ?? 0) + 1);
  }),
);
console.log(`At 5 words: ${pairs} pairs, ${betweenBooks} between books`);
console.log(
  `Most pairs between books: ${[...bookPairs]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k, n]) => `${k} ${n}`)
    .join('; ')}`,
);
