// The letter-level rules of Hebrew text: which characters are points and
// accents, and which ones separate one word from the next.
//
// Everything that reads Hebrew finds its words through here, so that search,
// the clickable words in the popup and the highlighter agree about where a
// word ends.

import type { TextRange } from '@torahmap/utils';

// Points and accents share a Unicode range with four characters that are not
// decoration at all.
const NIKKUD_START = 0x0591;
const NIKKUD_END = 0x05c7;

// These sit inside the range above but separate words rather than sit on one.
// Sefaria ends every verse with a sof pasuq attached to the last word, so a
// rule that misses these loses that word.
const SEPARATOR_CODES = [
  0x05be, // ־ maqaf, the hyphen joining two words into one accent unit
  0x05c0, // ׀ paseq, a light pause drawn between two words
  0x05c3, // ׃ sof pasuq, the colon ending a verse
  0x05c6, // ׆ nun hafukha, the inverted nun bracketing Numbers 10:35-36
];

/** The four characters above, as a string. */
export const HEBREW_SEPARATORS = String.fromCharCode(...SEPARATOR_CODES);

// U+034F COMBINING GRAPHEME JOINER. Sefaria writes ירושל͏ם with one inside the
// word, where it renders as nothing and matches nothing; without this, every
// lookup of Jerusalem misses.
const GRAPHEME_JOINER = 0x034f;

/** Is this one of the four Hebrew characters above that break words? */
export function isHebrewSeparator(code: number): boolean {
  return SEPARATOR_CODES.includes(code);
}

/**
 * Does `stripNikkud` drop this character? A point, an accent, or the grapheme
 * joiner, none of which a reader types or sees.
 *
 * Mapping a position back to the text it came from counts exactly what this
 * dropped. The two disagreeing does not fail loudly: it shifts every highlight
 * after the disagreement along by one character, which looks plausible.
 */
export function isNikkud(code: number): boolean {
  if (code === GRAPHEME_JOINER) return true;
  return code >= NIKKUD_START && code <= NIKKUD_END && !isHebrewSeparator(code);
}

/**
 * The body of a regular-expression character class holding every character
 * `isNikkud` drops, and the four separators inside the point range besides.
 */
export const POINT_RANGE_CLASS =
  String.fromCharCode(GRAPHEME_JOINER) +
  String.fromCharCode(NIKKUD_START) +
  '-' +
  String.fromCharCode(NIKKUD_END);

const HEBREW_LETTER = /[\u05D0-\u05EA]/;

/** Does this text hold a Hebrew letter? */
export function isHebrew(text: string): boolean {
  return HEBREW_LETTER.test(text);
}

// The brackets Sefaria prints around a corrected word's two spellings. No
// bracket sits between two letters, so counting them as separators leaves
// every verse's words, and their line-up with BHSA, unchanged.
const BRACKETS = new Set(['(', ')', '[', ']']);

/** Whitespace, hyphen, a bracket, or one of the four Hebrew characters that break words. */
export function isWordSeparator(char: string): boolean {
  return separatesWordsAt(char.codePointAt(0)!);
}

function separates(char: string): boolean {
  return (
    /\s/.test(char) || isHebrewSeparator(char.codePointAt(0)!) || char === '-' || BRACKETS.has(char)
  );
}

// `separates` worked out ahead for every code up to the end of the Hebrew block, which is nearly
// every character of the text: running its regular expression on each one made splitting the
// whole Tanakh several times slower.
const TABLE_END = 0x0600;
const SEPARATES_BELOW_TABLE_END = Uint8Array.from({ length: TABLE_END }, (_, code) =>
  separates(String.fromCharCode(code)) ? 1 : 0,
);

function separatesWordsAt(code: number): boolean {
  return code < TABLE_END
    ? SEPARATES_BELOW_TABLE_END[code] === 1
    : separates(String.fromCodePoint(code));
}

/** Is there nothing but word breaks between these two positions of the text? */
export function onlySeparators(text: string, from: number, to: number): boolean {
  return [...text.slice(from, to)].every(isWordSeparator);
}

/** Drop the points and accents, keeping final forms and separators as written. */
export function stripNikkud(text: string): string {
  let result = '';
  for (const char of text) {
    if (!isNikkud(char.charCodeAt(0))) result += char;
  }
  return result;
}

export interface TextWord extends TextRange {
  word: string;
}

/** The words of a piece of text, with where each one sits in that same text. */
export function splitIntoWords(text: string): TextWord[] {
  const words: TextWord[] = [];
  let start = 0;

  while (start < text.length) {
    while (start < text.length && separatesWordsAt(text.charCodeAt(start))) start++;
    if (start >= text.length) break;

    let end = start;
    while (end < text.length && !separatesWordsAt(text.charCodeAt(end))) end++;

    words.push({ word: text.slice(start, end), start, end });
    start = end;
  }

  return words;
}

/** Where the character at a position of nikkud-stripped text sits in the text it came from. */
export function mapStrippedToOriginal(original: string, strippedPos: number): number {
  if (strippedPos < 0) return 0;

  let stripped = 0;
  for (let i = 0; i < original.length; i++) {
    if (isNikkud(original.charCodeAt(i))) continue;
    if (stripped === strippedPos) return i;
    stripped++;
  }
  return original.length;
}

/**
 * Where a stretch of nikkud-stripped text falls in the text it came from: from
 * its first letter to past the points and accents on its last, so a mark
 * carries every point of the letters it covers and none of its neighbors'.
 */
export function mapStrippedRangeToOriginal(original: string, { start, end }: TextRange): TextRange {
  if (end <= start) {
    const at = mapStrippedToOriginal(original, start);
    return { start: at, end: at };
  }
  let after = mapStrippedToOriginal(original, end - 1) + 1;
  while (after < original.length && isNikkud(original.charCodeAt(after))) after++;
  return { start: mapStrippedToOriginal(original, start), end: after };
}

/** `text` with each letter written as one character with its point, וּ (U+FB35), as letter and point. */
export function decomposePresentationForms(text: string): string {
  return text.replace(/[\uFB1D-\uFB4F]/g, (char) => char.normalize('NFD'));
}
