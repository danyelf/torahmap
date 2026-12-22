/**
 * What does a search that finds nothing offer instead?
 *
 * Prints the words `wordsToTry` offers for searches readers made that failed,
 * with how many verses each finds, and how long the first and later ones take.
 *
 *     npx tsx scripts/search/no-match-report.ts [word...]
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hebrewOrEnglish } from '@torahmap/hebrew';
import { itemsForTerm } from '@torahmap/search/textIndex.ts';
import { STRUCTURE_FILE, TEXTS_FILE } from '../../apps/tanakh/src/verseTexts.ts';
import { TANAKH_LANGUAGES } from '../../apps/tanakh/src/search/languages.ts';
import { buildTextIndex } from '../../apps/tanakh/src/search/search.ts';
import { wordsToTry } from '../../apps/tanakh/src/search/wordsToTry.ts';

const read = (file: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/data', file), 'utf8'));
const index = buildTextIndex(read(TEXTS_FILE), read(STRUCTURE_FILE));

const FAILED = [
  ...['Beersheba', "Be'er sheva", 'rebecca', 'rivkah', 'isac', 'issac', 'Bezalal', 'asneth'],
  ...['avraham', 'hineni', 'morasha', 'shema yisrael', 'tzaraat', 'tzadik', 'timshel', 'tzohar'],
  ...['toshav', 'maror', 'homosexuality', 'intermarriage', 'pork', 'devil', 'hell', 'jesus'],
  ...['messiah', 'maccabee', 'YHWH', 'vayigash', 'vayetze', 'pinchas'],
];

const verses = (word: string) => {
  const language = TANAKH_LANGUAGES.find((l) => l.id === hebrewOrEnglish(word))!;
  return itemsForTerm(index, word, language, 'word').size;
};

const typedWords = process.argv.length > 2 ? process.argv.slice(2) : FAILED;
const times: number[] = [];
console.log('| Typed | Offered (verses with that exact word) |\n|---|---|');
for (const typed of typedWords) {
  const start = performance.now();
  const offered = wordsToTry(index, typed);
  times.push(performance.now() - start);
  console.log(`| ${typed} | ${offered.map((w) => `${w} (${verses(w)})`).join(', ') || '–'} |`);
}
const [first, ...later] = times;
console.log(
  `\nFirst ${first.toFixed()} ms, later ones at most ${Math.max(0, ...later).toFixed()} ms`,
);
