// Every sentence's Hebrew, and which other days say what is searched.
import { append } from '@torahmap/kit/text/append.ts';
import { memoByValue } from '@torahmap/utils';
import { TERM_SEARCH_PARAMS } from '@torahmap/link';
import { hebrew } from '@torahmap/hebrew';
import { optional } from '@torahmap/kit/data/files.ts';
import {
  activeTerms,
  buildTextIndex,
  createTermSearch,
  resultsOf,
  type SearchEntry,
  type TermSettings,
} from '@torahmap/search';
import {
  placeOf,
  SENTENCES_FILE,
  structureFile,
  textsFile,
  type Sentences,
  type Structure,
  type Texts,
} from './data.ts';
import { dayLink, linkOnReach, SQUARE_KEY } from './dayLink.ts';
import { DAYS, type DaySlug } from './days.ts';
import type { SentenceItem } from './layout.ts';

export interface LiturgySearchData {
  structure: Structure;
  texts: Texts;
  sentences: Sentences | null;
}

const HEBREW = hebrew();
const LANGUAGES = [HEBREW];

/** One entry for each sentence; a Torah reading's squares have no text to find. */
export function* sentenceEntries({
  structure,
  texts,
}: Pick<LiturgySearchData, 'structure' | 'texts'>): Iterable<SearchEntry> {
  for (const service of structure.services)
    for (const section of service.sections)
      for (const prayer of section.prayers)
        for (const square of prayer.squares) {
          if (square.reading) continue;
          yield {
            id: square.id,
            ref: placeOf(section, prayer),
            text: { [HEBREW.id]: texts.he[square.id] ?? '' },
          };
        }
}

// Per file, not per data: the other days' sentences landing must not build this day's index again.
const indexes = memoByValue((structure: Structure) =>
  memoByValue((texts: Texts) => buildTextIndex(sentenceEntries({ structure, texts }), LANGUAGES)),
);

const sentenceIndex = memoByValue(({ sentences }: Sentences) =>
  buildTextIndex(
    sentences.map(([he], i) => ({ id: String(i), ref: '', text: { [HEBREW.id]: he } })),
    LANGUAGES,
  ),
);

/** How many squares of each day the search finds, by the day's slug. */
export function countsByDay(file: Sentences, settings: TermSettings): Map<DaySlug, number> {
  const found = resultsOf(sentenceIndex(file), activeTerms(settings), {
    languages: LANGUAGES,
    x: null,
  });
  return new Map(
    file.days.map((day, i) => [
      day,
      found.reduce((sum, { id }) => sum + file.sentences[Number(id)][1][i], 0),
    ]),
  );
}

/** The other days the search finds something on, each a link to that day with the same search. */
function otherDays(day: DaySlug, file: Sentences, settings: TermSettings): Node | null {
  const counts = countsByDay(file, settings);
  const links = DAYS.filter(({ slug }) => slug !== day && counts.get(slug)).map(({ slug, name }) =>
    linkOnReach(`${name} (${counts.get(slug)})`, () => dayLink(location.search, slug, SQUARE_KEY)),
  );
  if (links.length === 0) return null;
  const line = document.createElement('div');
  line.className = 'search-other-days';
  append(line, 'Other days: ', ...links.flatMap((link, i) => (i ? [' · ', link] : [link])));
  return line;
}

export const liturgySearch = (day: DaySlug) =>
  createTermSearch<SentenceItem, LiturgySearchData>({
    languages: LANGUAGES,
    data: {
      structure: structureFile(day),
      texts: textsFile(day),
      sentences: optional(SENTENCES_FILE),
    },
    index: ({ structure, texts }) => indexes(structure)(texts),
    noun: { one: 'sentence', many: 'sentences' },
    placeholder: 'Search the services…',
    description: 'Finds a word or phrase in the Hebrew of any sentence.',
    urlParams: TERM_SEARCH_PARAMS,
    redrawsInPlace: (before, after) =>
      before.structure === after.structure && before.texts === after.texts,
    underCount: ({ sentences }, settings) => sentences && otherDays(day, sentences, settings),
  });
