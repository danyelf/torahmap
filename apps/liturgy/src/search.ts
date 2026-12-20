// Every sentence's Hebrew, and the English of the piece it is in.
import { memoByValue } from '@torahmap/utils';
import { TERM_SEARCH_PARAMS } from '@torahmap/link';
import { hebrew } from '@torahmap/hebrew';
import { buildTextIndex, createTermSearch, english, type SearchEntry } from '@torahmap/search';
import { placeOf, structureFile, textsFile, type Structure, type Texts } from './data.ts';
import type { DaySlug } from './days.ts';
import type { SentenceItem } from './layout.ts';

export interface LiturgySearchData {
  structure: Structure;
  texts: Texts;
}

const HEBREW = hebrew();
const LANGUAGES = [HEBREW, english];

/** One entry for each sentence; a Torah reading's squares have no text to find. */
export function* sentenceEntries({ structure, texts }: LiturgySearchData): Iterable<SearchEntry> {
  for (const service of structure.services)
    for (const section of service.sections)
      for (const prayer of section.prayers)
        for (const square of prayer.squares) {
          if (square.reading) continue;
          yield {
            id: square.id,
            ref: placeOf(section, prayer),
            text: {
              [HEBREW.id]: texts.he[square.id] ?? '',
              [english.id]: texts.pieces[square.piece].en,
            },
          };
        }
}

const indexes = memoByValue((data: LiturgySearchData) =>
  buildTextIndex(sentenceEntries(data), LANGUAGES),
);

export const liturgySearch = (day: DaySlug) =>
  createTermSearch<SentenceItem, LiturgySearchData>({
    languages: LANGUAGES,
    data: { structure: structureFile(day), texts: textsFile(day) },
    index: indexes,
    noun: { one: 'sentence', many: 'sentences' },
    placeholder: 'Search the services…',
    description: 'Finds a word or phrase in the Hebrew of any sentence, or in its English.',
    urlParams: TERM_SEARCH_PARAMS,
  });
