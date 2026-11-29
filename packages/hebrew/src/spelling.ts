// How a written form is folded to the spelling the search index and the
// dictionary are keyed on.

import { HEBREW_SEPARATORS, POINT_RANGE_CLASS } from './letters.ts';

// Shin and sin written as one character each, from the Hebrew presentation forms. BHSA uses these
// where Sefaria writes the plain letter and a dot, and the dot is stripped as a point, so the two
// sources would otherwise disagree about how to spell the same word. Both the generator and search
// fold them. The displayed text has none: the bundle splits them with decomposePresentationForms.
const PRESENTATION_FORM_MAP: Record<string, string> = {
  '\uFB2A': 'ש', // shin with shin dot
  '\uFB2B': 'ש', // shin with sin dot
};

const FINAL_FORM_MAP: Record<string, string> = {
  'ך': 'כ', // kaf sofit (U+05DA) → kaf (U+05DB)
  'ם': 'מ', // mem sofit (U+05DD) → mem (U+05DE)
  'ן': 'נ', // nun sofit (U+05DF) → nun (U+05E0)
  'ף': 'פ', // pe sofit (U+05E3) → pe (U+05E4)
  'ץ': 'צ', // tzadi sofit (U+05E5) → tzadi (U+05E6)
};

const FINAL_FORMS = new RegExp(`[${Object.keys(FINAL_FORM_MAP).join('')}]`, 'g');

/** `text` with its final letters written as their plain ones. */
export function foldFinalLetters(text: string): string {
  return text.replace(FINAL_FORMS, (char) => FINAL_FORM_MAP[char]);
}

// Whitespace is already a break and is left as written; it is the Hebrew separators that have to
// become one, so that a typed space matches them.
const SPACED_SEPARATORS = Object.fromEntries(
  [...HEBREW_SEPARATORS, '-'].map((char) => [char, ' ']),
);

// What each changed character becomes. A point, an accent or the grapheme joiner matches
// FOLDED_CHARS but has no entry, and is dropped.
const FOLDED: Record<string, string> = {
  ...PRESENTATION_FORM_MAP,
  ...FINAL_FORM_MAP,
  ...SPACED_SEPARATORS,
};
const FOLDED_CHARS = new RegExp(
  `[${POINT_RANGE_CLASS}${Object.keys(FOLDED).join('').replace('-', '\\-')}]`,
  'g',
);

/**
 * The spelling a word is indexed and searched under: points and accents gone,
 * final forms folded to their plain letters, and every separator written as a
 * space so that a typed space matches a maqaf.
 */
export function normalizeHebrewForSearch(text: string): string {
  return text.replace(FOLDED_CHARS, (char) => FOLDED[char] ?? '');
}
