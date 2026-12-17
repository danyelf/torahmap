// Search's files, and the text index and dictionary it builds from them.
import type { TextIndex } from '@torahmap/search';
import { optional } from '@torahmap/kit/data/files.ts';
import { ALIGNMENT_FILE, type Alignment } from '../alignment.ts';
import { STRUCTURE_FILE, TEXTS_FILE, type VerseTexts } from '../verseTexts.ts';
import type { Parse } from './dictionary.ts';
import {
  buildDictionary,
  buildTextIndex,
  type BookOrder,
  type Dictionary,
  type DictionaryFiles,
} from './search.ts';

export type { DictionaryFiles };

/**
 * What search reads: the book order, the verse texts, the three lexeme files, the per-word parse,
 * and which English words translate which Hebrew.
 */
export interface SearchData extends DictionaryFiles {
  structure: BookOrder;
  texts: VerseTexts;
  parse: Parse | null;
  alignment: Alignment | null;
}

export const DICTIONARY_FILES = {
  lexicon: 'search/lexicon.json',
  forms: 'search/word-lexemes.json',
  verseLexemes: 'search/verse-lexemes.json',
} as const;

export const SEARCH_FILES = {
  structure: STRUCTURE_FILE,
  texts: TEXTS_FILE,
  ...DICTIONARY_FILES,
  parse: optional('search/verse-morphology.json'),
  alignment: optional(ALIGNMENT_FILE),
} as const;

/** The files that only mark words in a verse, not find verses. */
export const MARK_ONLY_FILES: readonly (keyof SearchData)[] = ['parse', 'alignment'];

export function textIndexOf(data: SearchData): TextIndex {
  return buildTextIndex(data.texts, data.structure);
}

export function dictionaryOf(data: SearchData): Dictionary {
  return buildDictionary(data);
}
