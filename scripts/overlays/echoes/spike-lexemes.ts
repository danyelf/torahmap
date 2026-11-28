// Throwaway: how many checklist verses each way of reading a verse's words finds.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBooks } from './generate.ts';
import { echoesAnywhere, type Book } from './echoes.ts';

const DATA = join(import.meta.dirname, '../../../public/data/search');
const morph = JSON.parse(readFileSync(join(DATA, 'verse-morphology.json'), 'utf8'));
const lexicon: string[][] = JSON.parse(readFileSync(join(DATA, 'lexicon.json'), 'utf8')).lexemes;

const { books, refs } = readBooks();
const where = books.flatMap(({ name }, b) =>
  refs[b].map(([chapter]) => ({ book: name, chapter: Number(chapter) })),
);

function lexemeBooks(drop: Set<string>): Book[] {
  return books.map(({ name }, b) => ({
    name,
    verses: refs[b].map(([c, v]) => {
      const entry = morph.verses[`${name.replace(/ /g, '.')}.${c}.${v}`];
      if (!entry) return [];
      const [morphemes, counts] = entry as [[number, number][], number[]];
      const out: string[] = [];
      let at = 0;
      for (const n of counts) {
        const lex = morphemes.slice(at, at + n).map(([l]) => l);
        at += n;
        const kept = lex.filter((l) => !drop.has(lexicon[l][3]));
        if (kept.length) out.push(kept.join('+'));
      }
      return out;
    }),
  }));
}

type Range = [string, number, number];
const inside = (p: number, [book, from, to]: Range) =>
  where[p].book === book && where[p].chapter >= from && where[p].chapter <= to;
const sk: Range[] = ['I Samuel', 'II Samuel', 'I Kings', 'II Kings'].map((b) => [b, 1, 99]);
const chr: Range[] = ['I Chronicles', 'II Chronicles'].map((b) => [b, 1, 99]);
const parallels: [string, Range[], Range[]][] = [
  ['Ps14>53', [['Psalms', 14, 14]], [['Psalms', 53, 53]]],
  ['Ps60>108', [['Psalms', 60, 60]], [['Psalms', 108, 108]]],
  ['Ex25-31>35-40', [['Exodus', 25, 31]], [['Exodus', 35, 40]]],
  ['2Sam22>Ps18', [['II Samuel', 22, 22]], [['Psalms', 18, 18]]],
  ['Isa36-39>2Ki', [['Isaiah', 36, 39]], [['II Kings', 18, 20]]],
  ['Chr>Sam/Ki', chr, sk],
];

function measure(label: string, bs: Book[]) {
  const echoes = echoesAnywhere(bs);
  for (const min of [5, 8]) {
    const pairs = echoes.reduce((n, o, a) => n + o.filter(([b, w]) => a < b && w >= min).length, 0);
    const found = parallels.map(([l, from, to]) => {
      let total = 0;
      let hit = 0;
      echoes.forEach((others, p) => {
        if (!from.some((r) => inside(p, r))) return;
        total++;
        if (others.some(([o, w]) => w >= min && to.some((r) => inside(o, r)))) hit++;
      });
      return `${l} ${hit}/${total}`;
    });
    console.log(`${label} ${min}+: ${pairs} pairs | ${found.join(' | ')}`);
  }
}

// measure('spelling', books);
// measure('lexemes', lexemeBooks(new Set()));
// measure('no conj/art', lexemeBooks(new Set(['conj', 'art'])));
// measure('no conj/art/prep', lexemeBooks(new Set(['conj', 'art', 'prep'])));

// Passages: chains of pairs moving forward together, each step at most GAP verses on either side.
const GAP = 6;
function passages(echoes: [number, number][][], min: number) {
  const has = (a: number, b: number) => echoes[a]?.some(([o, w]) => o === b && w >= min);
  const seen = new Set<string>();
  const out: { a: [number, number]; b: [number, number]; pairs: number }[] = [];
  echoes.forEach((others, a0) =>
    others.forEach(([b0, w]) => {
      if (w < min || a0 > b0 || seen.has(`${a0} ${b0}`)) return;
      // walk back to the chain's start
      let [a, b] = [a0, b0];
      for (let moved = true; moved;) {
        moved = false;
        outer: for (let da = 1; da <= GAP; da++)
          for (let db = 1; db <= GAP; db++)
            if (has(a - da, b - db) && a - da < b - db) {
              a -= da;
              b -= db;
              moved = true;
              break outer;
            }
      }
      const start: [number, number] = [a, b];
      let pairs = 1;
      seen.add(`${a} ${b}`);
      for (let moved = true; moved;) {
        moved = false;
        outer2: for (let reach = 2; reach <= 2 * GAP; reach++)
          for (let da = 1; da <= GAP; da++) {
            const db = reach - da;
            if (db >= 1 && db <= GAP && has(a + da, b + db)) {
              a += da;
              b += db;
              pairs++;
              seen.add(`${a} ${b}`);
              moved = true;
              break outer2;
            }
          }
      }
      out.push({ a: [start[0], a], b: [start[1], b], pairs });
    }),
  );
  return out;
}

const name = (p: number) => `${where[p].book} ${where[p].chapter}`;
function measurePassages(label: string, bs: Book[], min: number, least: number) {
  const echoes = echoesAnywhere(bs);
  const ps = passages(echoes, min).filter(({ pairs }) => pairs >= least);
  const covered = new Map<number, Set<number>>(); // verse -> passages' other-side verses
  for (const { a, b } of ps) {
    for (let v = a[0]; v <= a[1]; v++) {
      if (!covered.has(v)) covered.set(v, new Set());
      covered.get(v)!.add(b[0]);
    }
    for (let v = b[0]; v <= b[1]; v++) {
      if (!covered.has(v)) covered.set(v, new Set());
      covered.get(v)!.add(a[0]);
    }
  }
  const found = parallels.map(([l, from, to]) => {
    let total = 0,
      hit = 0;
    where.forEach((_, p) => {
      if (!from.some((r) => inside(p, r))) return;
      total++;
      if ([...(covered.get(p) ?? [])].some((o) => to.some((r) => inside(o, r)))) hit++;
    });
    return `${l} ${hit}/${total}`;
  });
  const verses = [...covered.keys()].length;
  console.log(
    `PASSAGES ${label} ${min}w ≥${least} pairs: ${ps.length} passages, ${verses} verses | ${found.join(' | ')}`,
  );
  return ps;
}

const lex = lexemeBooks(new Set(['conj', 'art']));
for (const least of []) {
  measurePassages('spelling', books, 5, least);
  measurePassages('lexemes', lex, 5, least);
}
const ps = measurePassages('lexemes', lex, 5, 3);
console.log(`\nLongest: `);
for (const p of [...ps].sort((x, y) => y.pairs - x.pairs).slice(0, 40))
  console.log(
    `  ${p.pairs} pairs: ${name(p.a[0])}–${name(p.a[1])} (${p.a[1] - p.a[0] + 1} v) ≈ ${name(p.b[0])}–${name(p.b[1])} (${p.b[1] - p.b[0] + 1} v)`,
  );
const sizes = [3, 4, 5, 8, 12, 20].map((n) => `${n}+: ${ps.filter((p) => p.pairs >= n).length}`);
console.log(sizes.join('  '));
const uniq = new Map(ps.map((p) => [`${p.a} ${p.b}`, p]));
console.log(`distinct passages: ${uniq.size}`);
const small = [...uniq.values()].filter((p) => p.pairs <= 4);
for (let i = 0; i < small.length; i += Math.ceil(small.length / 25)) {
  const p = small[i];
  console.log(
    `  ${p.pairs}: ${name(p.a[0])}:${refs.flat()[p.a[0]][1]}–${refs.flat()[p.a[1]][1]} ≈ ${name(p.b[0])}:${refs.flat()[p.b[0]][1]}–${refs.flat()[p.b[1]][1]}`,
  );
}
const today = echoesAnywhere(books).filter((o) => o.some(([, w]) => w >= 5)).length;
console.log(`verses with a spelled echo today: ${today}`);
