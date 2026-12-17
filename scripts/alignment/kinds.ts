// Which kind of text a verse is, by its book: the alignment's errors differ by kind.

import { allPassages, placeOf } from './align.ts';

export const GENRES = ['narrative', 'law', 'poetry', 'prophecy', 'Aramaic'] as const;
export type Genre = (typeof GENRES)[number];
const LAW = ['Leviticus', 'Deuteronomy'];
const POETRY = ['Psalms', 'Proverbs', 'Job', 'Song of Songs', 'Lamentations', 'Ecclesiastes'];
const PROPHECY = [
  ...['Isaiah', 'Jeremiah', 'Ezekiel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah'],
  ...['Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Daniel'],
];
// Daniel 2:4 turns to Aramaic halfway through; the verses after it are wholly Aramaic.
const ARAMAIC: [string, number, number, number, number][] = [
  ['Daniel', 2, 5, 7, 28],
  ['Ezra', 4, 8, 6, 18],
  ['Ezra', 7, 12, 7, 26],
];

export function genreOf(key: string): Genre {
  const { book, chapter, verse } = placeOf(key);
  const at = Number(chapter) * 1000 + Number(verse);
  if (
    ARAMAIC.some(
      ([b, c1, v1, c2, v2]) => b === book && at >= c1 * 1000 + v1 && at <= c2 * 1000 + v2,
    )
  )
    return 'Aramaic';
  if (LAW.includes(book)) return 'law';
  if (POETRY.includes(book)) return 'poetry';
  if (PROPHECY.includes(book)) return 'prophecy';
  return 'narrative';
}

/**
 * Prints the passages with a verse of the kinds named, for align.ts:
 *
 *     node scripts/alignment/kinds.ts poetry prophecy Aramaic > passages.json
 */
if (import.meta.main) {
  const kinds = process.argv.slice(2);
  const chosen = allPassages().filter((keys) => keys.some((key) => kinds.includes(genreOf(key))));
  console.log(JSON.stringify(chosen));
}
