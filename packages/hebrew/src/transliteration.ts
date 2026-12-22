// Hebrew written in English letters, as names of books and tractates are.

import { foldFinalLetters } from './spelling.ts';

/** A word in English letters with the usual transliterations of one Hebrew letter written alike. */
const oneSpelling = (word: string): string =>
  word
    .replace(/kh|ch/g, 'h')
    .replace(/ph/g, 'f')
    .replace(/tz|ts/g, 'z')
    .replace(/[qc]/g, 'k')
    .replace(/[vw]/g, 'b');

const singleLetters = (word: string): string => word.replace(/(.)\1+/g, '$1');

/**
 * A word as it sounds rather than as it is spelled, so that the ways one
 * Hebrew name is written in English letters come out alike: the
 * transliterations of one Hebrew letter written alike, a closing -ah or -s
 * dropped or written as -t, vowels after the first letter gone, and doubled
 * letters single. A word in Hebrew letters loses its vowel letters and its
 * final forms. Expects lower case.
 */
export function soundOfName(word: string): string {
  const sounds = oneSpelling(foldFinalLetters(word)).replace(/ah$/, 'a').replace(/s$/, 't');
  const consonants = sounds[0] + sounds.slice(1).replace(/[aeiouוי]/g, '');
  return singleLetters(consonants);
}

/**
 * A word in English letters by its sound, vowels kept: hineni and hinneni come
 * out alike, hineni and hanani do not. p and f are one letter in Hebrew, a
 * closing -ah or -eh ends in a silent h, and the first syllable's e may be a
 * shva, which some write and some do not (bracha, beracha). Expects lower case.
 */
export function soundWithVowels(word: string): string {
  const sounds = oneSpelling(word.replace(/([aeiou])h$/, '$1'))
    .replace(/p/g, 'f')
    .replace(/yi/g, 'i')
    .replace(/ei/g, 'e')
    .replace(/y$/, 'i');
  return singleLetters(sounds).replace(/^(sh|[^aeiou])e/, '$1');
}

const LETTERS: Record<string, string> = {
  ב: 'b',
  ג: 'g',
  ד: 'd',
  ה: 'h',
  ו: 'v',
  ז: 'z',
  ח: 'ch',
  ט: 't',
  י: 'y',
  כ: 'ch',
  ל: 'l',
  מ: 'm',
  נ: 'n',
  ס: 's',
  פ: 'f',
  צ: 'z',
  ק: 'k',
  ר: 'r',
  ש: 'sh',
  ת: 't',
};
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
  '\u05c7': 'o',
};
const VOWEL = '[\u05b1-\u05bb\u05c7]';
const ACCENTS_AND_SHIN_DOT = /[\u0591-\u05af\u05bd\u05c1]/g;
const SIN = /ש([\u05b0-\u05bc\u05c7]*)\u05c2/g;
const HARD_KAF = /כ(?=[\u05b0-\u05bb\u05c7]*\u05bc)/g;
/** The patah under a closing guttural is said before it: ruach, not rucha. */
const CLOSING_PATAH = /([חע]|ה(?=\u05b7\u05bc))\u05b7\u05bc?$/;
const SILENT_YOD_BEFORE_VAV = /\u05b8יו$/;
const SILENT_YOD = new RegExp(`([\u05b4-\u05b6]\u05bc?)י(?!${VOWEL}|[\u05b0\u05bc])`, 'g');
const VAV_AS_O = /ו\u05b9/g;
const VAV_AS_U = new RegExp(`ו\u05bc(?!${VOWEL}|\u05b0)`, 'g');

/** A pointed Hebrew word by the sound its points give it, written as `soundWithVowels` writes one. */
export function soundOfPointed(word: string): string {
  const said = foldFinalLetters(word.normalize('NFD').replace(ACCENTS_AND_SHIN_DOT, ''))
    .replace(SIN, 'ס$1')
    .replace(HARD_KAF, 'k')
    .replace(CLOSING_PATAH, 'a$1')
    .replace(SILENT_YOD_BEFORE_VAV, '\u05b8ו')
    .replace(SILENT_YOD, '$1')
    .replace(VAV_AS_O, 'o')
    .replace(VAV_AS_U, 'u')
    .replace(/[^a-z]/g, (char) => LETTERS[char] ?? VOWELS[char] ?? '');
  return soundWithVowels(said);
}
