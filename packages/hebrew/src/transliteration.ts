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
 * out alike, hineni and hanani do not. p and f are one letter in Hebrew, and a
 * closing h is silent. Expects lower case.
 */
export function soundWithVowels(word: string): string {
  return singleLetters(oneSpelling(word).replace(/p/g, 'f').replace(/h$/, ''));
}

const LETTERS: Record<string, string> = {
  ב: 'b',
  ג: 'g',
  ד: 'd',
  ה: 'h',
  ו: 'v',
  ז: 'z',
  ח: 'h',
  ט: 't',
  י: 'y',
  כ: 'k',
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
};
const ACCENTS = /[\u0591-\u05af\u05bd]/g;
const SIN = /ש([\u05b0-\u05bc]*)\u05c2/g;
const YOD_OF_LONG_I = /(\u05b4\u05bc?)י(?![\u05b0-\u05bc])/g;
const VAV_AS_O = /ו\u05b9/g;
const VAV_AS_U = /ו\u05bc(?![\u05b0-\u05bb])/g;

/** A pointed Hebrew word by the sound its points give it, written as `soundWithVowels` writes one. */
export function soundOfPointed(word: string): string {
  const said = foldFinalLetters(word.normalize('NFD').replace(ACCENTS, ''))
    .replace(SIN, 'ס$1')
    .replace(YOD_OF_LONG_I, '$1')
    .replace(VAV_AS_O, 'o')
    .replace(VAV_AS_U, 'u')
    .replace(/[^a-z]/g, (char) => LETTERS[char] ?? VOWELS[char] ?? '');
  return soundWithVowels(said);
}
