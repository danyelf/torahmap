// Hebrew as search reads it. Shaped to @torahmap/search's SearchLanguage, which
// this package does not import: the apps that pass it to search check the fit.
import type { TextRange } from '@torahmap/utils';
import {
  isHebrew,
  isWordSeparator,
  mapStrippedRangeToOriginal,
  splitIntoWords,
  stripNikkud,
} from './letters.ts';
import { normalizeHebrewForSearch } from './spelling.ts';

const LETTER = /[א-ת]/;
export const PREFIX_LETTER = /[דולבכשמה]/;

/**
 * The runs of prefix letters in front of a word, in the order Hebrew and
 * Aramaic stack them, plus six pairs found in the Talmud: ו first; then one ש
 * or ד, perhaps led by ב, ל or מ and then כ (לכשיבוא); then ב, כ, ל or מ
 * alone or as one of the pairs מב, מל, מכ, בכ, כב, כל (מבחוץ, כלאחר), or
 * else ה, perhaps after מ, never after ב, כ, ל, which drop it (בבית, not
 * בהבית). The question ה, which the grammar puts first, is left out: every
 * run in the Talmud starting הב, הכ or הל is "the" and a word.
 */
export const PREFIX_RUN = /^ו?(?:[בלמ]?כ?[שד])?(?:מ[בכל]|בכ|כ[בל]|[בכלמ]|מ?ה)?$/;

// A search asks with the same term for every verse; splitting it each time
// doubles the cost of the search.
let split: { needle: string; words: string[] } = { needle: '', words: [] };

function wordsOf(needle: string): string[] {
  if (split.needle !== needle) {
    split = { needle, words: splitIntoWords(needle).map(({ word }) => word) };
  }
  return split.words;
}

/**
 * A word, or phrase. Between a phrase's words any run of non-letters will do:
 * the text writes `[לְכָה־]נָּא` and the reader types לכה נא, and a paseq folds
 * to a space between two others.
 *
 * As `whole` words, with no letter on either side. Otherwise only a break typed
 * at the term's own start or end must be there: אל־ is not the start of אלהים.
 *
 * With `prefixes`, a whole first word may carry a run of prefix letters in
 * front, in an order `PREFIX_RUN` allows, and the stretch starts at the first:
 * רבי finds כשרבי, but יפה does not find לכיפה. A prefix is not a word, so the
 * letter before it must still end one: רבי does not find זרבי.
 *
 * Checked at each occurrence of the first word rather than by splitting the
 * text into words, which costs ten times as much on every verse searched.
 */
function phraseRanges(
  haystack: string,
  needle: string,
  limit: number,
  { whole, prefixes }: { whole: boolean; prefixes: boolean },
): TextRange[] {
  const words = wordsOf(needle);
  if (words.length === 0) return [];

  const ranges: TextRange[] = [];
  const edge = (i: number) => i < 0 || i >= haystack.length || !LETTER.test(haystack[i]);
  const edgeBefore = whole || isWordSeparator(needle[0]);
  const edgeAfter = whole || isWordSeparator(needle[needle.length - 1]);
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(words[0], from);
    if (at === -1) break;
    from = at + 1;
    let start = at;
    if (whole && prefixes) {
      while (start > 0 && PREFIX_LETTER.test(haystack[start - 1])) start--;
      if (!PREFIX_RUN.test(haystack.slice(start, at))) continue;
    }
    if (edgeBefore && !edge(start - 1)) continue;

    let end = at + words[0].length;
    for (const word of words.slice(1)) {
      let next = end;
      while (next < haystack.length && edge(next)) next++;
      end = next > end && haystack.startsWith(word, next) ? next + word.length : -1;
      if (end === -1) break;
    }
    if (end !== -1 && (!edgeAfter || edge(end))) {
      ranges.push({ start, end });
      if (ranges.length >= limit) break;
    }
  }
  return ranges;
}

/** Hebrew; with `prefixes`, a whole word may carry the letters the language attaches in front. */
export function hebrew({ prefixes = false }: { prefixes?: boolean } = {}) {
  return {
    id: 'he',
    rtl: true,
    claims: isHebrew,
    clean: stripNikkud,
    fold: normalizeHebrewForSearch,
    toOriginalRange: mapStrippedRangeToOriginal,
    wholeWords: (haystack: string, needle: string, limit: number) =>
      phraseRanges(haystack, needle, limit, { whole: true, prefixes }),
    substrings: (haystack: string, needle: string, limit: number) =>
      phraseRanges(haystack, needle, limit, { whole: false, prefixes }),
  } as const;
}

/** The language `text` is written in, named as a text's languages are: 'he' with Hebrew letters, 'en' without. */
export function hebrewOrEnglish(text: string): 'he' | 'en' {
  return isHebrew(text) ? 'he' : 'en';
}
