/**
 * What matching on dictionary words instead of spellings does to Echoes: how many verses light,
 * how many of them only through a formula, which books gain most, and the famous parallels.
 *
 * Run with: npx tsx scripts/overlays/echoes/lexemes-report.ts
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBooks } from './generate.ts';
import { echoesAnywhere, FORMULA_VERSES, type Book } from './echoes.ts';
import { checklist } from './checklist.ts';

// The attached "and" and "the" are dropped when matching, so ויאמר matches יאמר. A word's last
// morpheme is its stem, and is kept: אם "if" and כי are conjunctions too.
const PREFIXES = new Set(['conj', 'art']);

const DATA = join(import.meta.dirname, '../../../public/data/search');
const morph = JSON.parse(readFileSync(join(DATA, 'verse-morphology.json'), 'utf8'));
const lexicon: string[][] = JSON.parse(readFileSync(join(DATA, 'lexicon.json'), 'utf8')).lexemes;

const { books, refs } = readBooks();
const bookOf = books.flatMap(({ name }, b) => refs[b].map(() => name));
const chapterOf = books.flatMap((_, b) => refs[b].map(([c]) => Number(c)));

/** Each verse as its dictionary words; a printed word's morphemes join with '+'. */
const lexemeBooks: Book[] = books.map(({ name }, b) => ({
  name,
  verses: refs[b].map(([c, v]) => {
    const [morphemes, counts] = morph.verses[`${name.replace(/ /g, '.')}.${c}.${v}`] as [
      [number, number][],
      number[],
    ];
    const out: string[] = [];
    let at = 0;
    for (const n of counts) {
      const kept = morphemes
        .slice(at, at + n)
        .map(([l]) => l)
        .filter((l, i) => i === n - 1 || !PREFIXES.has(lexicon[l][3]));
      at += n;
      if (kept.length) out.push(kept.join('+'));
    }
    return out;
  }),
}));
const gloss = (word: string) =>
  word
    .split('+')
    .map((l) => lexicon[Number(l)][2])
    .join('-');

/** The verses each run of `n` words is in. */
function runs(bs: Book[], n: number) {
  const at = new Map<string, number[]>();
  bs.flatMap(({ verses }) => verses).forEach((verse, v) => {
    const seen = new Set<string>();
    for (let p = 0; p + n <= verse.length; p++) {
      const run = verse.slice(p, p + n).join(' ');
      if (seen.has(run)) continue;
      seen.add(run);
      if (!at.has(run)) at.set(run, []);
      at.get(run)!.push(v);
    }
  });
  return at;
}

/** Verses with an echo at `n` words, and those whose every shared run is a formula. */
function lit(bs: Book[], n: number) {
  const any = new Set<number>();
  const rare = new Set<number>();
  for (const vs of runs(bs, n).values()) {
    if (vs.length < 2) continue;
    for (const v of vs) {
      any.add(v);
      if (vs.length <= FORMULA_VERSES) rare.add(v);
    }
  }
  return { any, formulaOnly: new Set([...any].filter((v) => !rare.has(v))) };
}

const total = bookOf.length;
const pct = (k: number, of = total) => `${((100 * k) / of).toFixed(1)}%`;
const spelled = (n: number) => lit(books, n);
const lexed = (n: number) => lit(lexemeBooks, n);

console.log(`Verses lit (of ${total}), and of them lit only through a formula`);
console.log(`(a run in more than ${FORMULA_VERSES} verses):\n`);
console.log('words | spelling: lit, formula-only | dictionary words: lit, formula-only');
for (const n of [4, 5, 6, 8, 10]) {
  const s = spelled(n);
  const l = lexed(n);
  console.log(
    `${String(n).padStart(5)} | ${s.any.size} (${pct(s.any.size)}), ${s.formulaOnly.size} | ` +
      `${l.any.size} (${pct(l.any.size)}), ${l.formulaOnly.size}`,
  );
}

const WORDS = 5;
const s5 = spelled(WORDS);
const l5 = lexed(WORDS);
const gained = [...l5.any].filter((v) => !s5.any.has(v));
const gainedFormula = gained.filter((v) => l5.formulaOnly.has(v));
console.log(
  `\nAt ${WORDS} words, dictionary words light ${gained.length} verses spelling does not; ` +
    `${gainedFormula.length} of them only through a formula.`,
);

console.log(`\nBooks by share of verses lit at ${WORDS} words: spelling → dictionary words`);
const byBook = books.map(({ name }) => {
  const vs = bookOf.flatMap((b, v) => (b === name ? [v] : []));
  const count = (set: Set<number>) => vs.filter((v) => set.has(v)).length;
  return {
    name,
    size: vs.length,
    s: count(s5.any),
    l: count(l5.any),
    lf: count(l5.formulaOnly),
  };
});
for (const b of [...byBook].sort((x, y) => y.l / y.size - x.l / x.size))
  console.log(
    `  ${b.name.padEnd(14)} ${pct(b.s, b.size).padStart(6)} → ${pct(b.l, b.size).padStart(6)}` +
      `  (formula-only ${pct(b.lf, b.size)})`,
  );

console.log(`\nThe biggest formulas at ${WORDS} dictionary words, one per overlapping group`);
const formulas = [...runs(lexemeBooks, WORDS)]
  .filter(([, vs]) => vs.length > FORMULA_VERSES)
  .sort((a, b) => b[1].length - a[1].length);
const spelledRuns = runs(books, WORDS);
const spelledMost = [...spelledRuns.values()].reduce((m, vs) => Math.max(m, vs.length), 0);
const shown: Set<number>[] = [];
for (const [run, vs] of formulas) {
  const set = new Set(vs);
  if (shown.some((s) => vs.filter((v) => s.has(v)).length > vs.length / 2)) continue;
  shown.push(set);
  if (shown.length > 15) break;
  const where = new Map<string, number>();
  for (const v of vs) where.set(bookOf[v], (where.get(bookOf[v]) ?? 0) + 1);
  const top = [...where]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, c]) => `${k} ${c}`);
  console.log(
    `  ${String(vs.length).padStart(4)}  ${run.split(' ').map(gloss).join(' ')}  (${top})`,
  );
}
console.log(
  `  ${formulas.length} formula runs in all; spelled, ` +
    `${[...spelledRuns.values()].filter((vs) => vs.length > FORMULA_VERSES).length} ` +
    `(the biggest in ${spelledMost} verses)`,
);

// The chapters that go from mostly dark to mostly lit.
console.log(`\nChapters gaining most lit verses at ${WORDS} words`);
const chapters = new Map<string, { size: number; s: number; l: number; lf: number }>();
bookOf.forEach((b, v) => {
  const key = `${b} ${chapterOf[v]}`;
  const c = chapters.get(key) ?? { size: 0, s: 0, l: 0, lf: 0 };
  c.size++;
  if (s5.any.has(v)) c.s++;
  if (l5.any.has(v)) c.l++;
  if (l5.formulaOnly.has(v)) c.lf++;
  chapters.set(key, c);
});
for (const [k, c] of [...chapters].sort((a, b) => b[1].l - b[1].s - (a[1].l - a[1].s)).slice(0, 15))
  console.log(`  ${k.padEnd(18)} ${c.s}/${c.size} → ${c.l}/${c.size}  (formula-only ${c.lf})`);

const lost = [...s5.any].filter((v) => !l5.any.has(v));
const flat = refs.flat();
console.log(
  `\nVerses lit by spelling but not by dictionary words at ${WORDS} words: ${lost.length}`,
);
for (const v of lost.slice(0, 12)) console.log(`  ${bookOf[v]} ${flat[v][0]}:${flat[v][1]}`);

console.log(`\nThe famous parallels, verses that find their partner`);
const read = { books, refs };
const spellingEchoes = echoesAnywhere(books);
const lexemeEchoes = echoesAnywhere(lexemeBooks);
for (const n of [5, 8]) {
  console.log(`  ${n} words, spelling:         ${checklist(spellingEchoes, read, n).join(' | ')}`);
  console.log(`  ${n} words, dictionary words: ${checklist(lexemeEchoes, read, n).join(' | ')}`);
}
