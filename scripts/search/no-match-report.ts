/**
 * What could a search that finds nothing offer instead?
 *
 * Tries two ways to answer searches readers made that failed, and prints what
 * each would offer: the nearest name in the English translation, and the
 * Hebrew words that sound like what was typed.
 *
 *     npx tsx scripts/search/no-match-report.ts [word...]
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { soundOfName } from '@torahmap/hebrew';

type Texts = Record<string, Record<string, Record<string, { he: string; en: string }>>>;
const texts = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../public/data/all-texts.json'), 'utf8'),
) as Texts;
const verses = Object.values(texts).flatMap((chapters) =>
  Object.values(chapters).flatMap((chapter) => Object.values(chapter)),
);

const TYPED = process.argv.slice(2);
const FAILED = [
  ...['Beersheba', "Be'er sheva", 'rebecca', 'rivkah', 'isac', 'issac', 'Bezalal', 'asneth'],
  ...['avraham', 'hineni', 'morasha', 'shema yisrael', 'tzaraat', 'tzadik', 'timshel', 'tzohar'],
  ...['toshav', 'maror', 'homosexuality', 'intermarriage', 'pork', 'devil', 'hell', 'jesus'],
  ...['messiah', 'maccabee', 'YHWH', 'vayigash', 'vayetze', 'pinchas'],
];

const lettersOf = (word: string) =>
  word
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

// A name is a word the translation never writes without a capital.
const counts = new Map<string, number>();
for (const { en } of verses)
  for (const [word] of en.matchAll(/\p{L}[\p{L}\p{M}]*(?:-\p{L}[\p{L}\p{M}]*)*/gu))
    counts.set(word, (counts.get(word) ?? 0) + 1);
const names = [...counts].filter(
  ([word]) => /^\p{Lu}/u.test(word) && !counts.has(word.toLowerCase()) && word.length > 2,
);

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Names that sound the same and differ in at most 3 of 7 letters: sound alone offers Hul for hell, and a letter off alone offers Jebus for jesus. */
function nearestNames(typed: string): string[] {
  const letters = lettersOf(typed);
  return names
    .map(([name, count]) => {
      const other = lettersOf(name);
      return {
        name,
        count,
        off: distance(letters, other),
        alike: soundOfName(letters) === soundOfName(other),
      };
    })
    .filter(({ off, alike }) => alike && off <= (letters.length * 3) / 7)
    .sort((a, b) => a.off - b.off || b.count - a.count)
    .slice(0, 3)
    .map(({ name, count, off }) => `${name} (${count}×, ${off} off)`);
}

const CONSONANTS: Record<string, string> = Object.fromEntries(
  [...'אבגדהוזחטיכךלמםנןסעפףצץקרשת'].map((letter, i) => [
    letter,
    [
      '',
      'b',
      'g',
      'd',
      'h',
      'v',
      'z',
      'h',
      't',
      'y',
      'k',
      'k',
      'l',
      'm',
      'm',
      'n',
      'n',
      's',
      '',
    ].concat(['f', 'f', 'z', 'z', 'k', 'r', 'sh', 't'])[i],
  ]),
);
const VOWELS: Record<string, string> = {
  '\u05b1': 'e',
  '\u05b2': 'a',
  '\u05b3': 'o',
  '\u05b4': 'i',
  '\u05b5': 'e',
  '\u05b6': 'e',
  '\u05b7': 'a',
  '\u05b8': 'a',
  '\u05b9': 'o',
  '\u05ba': 'o',
  '\u05bb': 'u',
};

/** A pointed Hebrew word in English letters, roughly as it is said. */
function said(word: string): string {
  return word
    .normalize('NFD')
    .replace(/ש([\u0591-\u05c7]*)\u05c2/g, 'ס$1')
    .replace(
      /\u05b4([\u0591-\u05af\u05bc\u05bd]*)י(?![\u0591-\u05c7]*[\u05b0-\u05bb])/g,
      '\u05b4$1',
    )
    .replace(/ו([\u0591-\u05af\u05bd]*)\u05b9/g, 'o')
    .replace(/ו\u05bc(?![\u05b0-\u05bb])/g, 'u')
    .replace(/[\u0591-\u05f4]/g, (c) => CONSONANTS[c] ?? VOWELS[c] ?? '');
}

/** How a word typed in English letters is said, with the spellings of one sound written alike. */
const saidAs = (typed: string) =>
  typed
    .replace(/kh|ch/g, 'h')
    .replace(/ph|p/g, 'f')
    .replace(/tz|ts/g, 'z')
    .replace(/[qc]/g, 'k')
    .replace(/w/g, 'v')
    .replace(/v/g, 'b')
    .replace(/h$/, '')
    .replace(/(.)\1+/g, '$1');

const bySaid = new Map<string, Map<string, number>>();
for (const { he } of verses)
  for (const word of he.split(/[\s־׀]+/)) {
    const key = saidAs(said(word));
    const plain = word.normalize('NFD').replace(/[^א-ת]/g, '');
    if (!key || plain.length < 2) continue;
    const words = bySaid.get(key) ?? new Map<string, number>();
    words.set(plain, (words.get(plain) ?? 0) + 1);
    bySaid.set(key, words);
  }

const soundsLike = (typed: string): string =>
  typed
    .split(/\s+/)
    .map((word) => {
      const found = [...(bySaid.get(saidAs(lettersOf(word))) ?? [])].sort((a, b) => b[1] - a[1]);
      return found.length
        ? found
            .slice(0, 3)
            .map(([w, n]) => `${w} (${n}×)`)
            .join(', ')
        : '–';
    })
    .join(' + ');

console.log(`${names.length} names, ${bySaid.size} Hebrew sounds\n`);
console.log('| Typed | Nearest name | Hebrew by sound |\n|---|---|---|');
for (const typed of TYPED.length ? TYPED : FAILED)
  console.log(`| ${typed} | ${nearestNames(typed).join(', ') || '–'} | ${soundsLike(typed)} |`);
