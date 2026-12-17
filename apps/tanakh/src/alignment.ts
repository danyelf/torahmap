// Which English words each Hebrew word of a verse becomes in the translation shown, and marks
// carried from one language to the other by it. Made by scripts/alignment/.

import { HEBREW } from '@torahmap/kit/controls/language.ts';
import type { TextWord } from '@torahmap/hebrew';
import type { TextRange } from '@torahmap/utils';
import { wordsRead } from './search/dictionary.ts';
import type { VerseText } from './verseTexts.ts';

export const ALIGNMENT_FILE = 'search/english-alignment.json';

/** By verse id: for each of the verse's `wordsRead`, the numbers of its `englishWords`. */
export type Alignment = Record<string, number[][]>;

// "Adam’s" is one word; a dash always divides.
const ENGLISH_WORD = /[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu;

export function englishWords(english: string): TextWord[] {
  return [...english.matchAll(ENGLISH_WORD)].map(({ 0: word, index }) => ({
    word,
    start: index,
    end: index + word.length,
  }));
}

/**
 * The words of the verse's other text that translate what `ranges` touch of its text in `from`,
 * a range to a word. None where the file is not in or does not fit the verse.
 */
export function translate(
  alignment: Alignment | null,
  verseId: string,
  { he, en }: VerseText,
  from: string,
  ranges: readonly TextRange[],
): TextRange[] {
  const pairs = alignment?.[verseId];
  const hebrew = wordsRead(he);
  if (ranges.length === 0 || pairs?.length !== hebrew.length) return [];
  const english = englishWords(en);
  const touched = (word: TextRange) =>
    ranges.some((range) => range.start < word.end && word.start < range.end);

  const translations =
    from === HEBREW
      ? english.filter((_, e) => hebrew.some((word, h) => pairs[h].includes(e) && touched(word)))
      : hebrew.filter((_, h) => pairs[h].some((e) => english[e] && touched(english[e])));
  return translations.map(({ start, end }) => ({ start, end }));
}
