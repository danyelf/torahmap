// Two things a row per term has to get right.
//
// Nothing stops a reader putting Hebrew in one row and English in the next —
// and nothing should, so language is decided per term. A row can also be blank,
// and a blank row means "nothing yet", not "everything".

import { describe, it, expect } from 'vitest';
import { buildTextIndex } from '../../src/search/search.ts';
import { addTerm, itemsForTerm, languageOf } from '@torahmap/search';
import { TANAKH_LANGUAGES } from '../../src/search/languages.ts';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';
import { ALL_TEXTS_FIXTURE } from '../helpers/mixedLanguageTexts.ts';
import { meaningsFor, versesFor } from '../../src/search/dictionary.ts';
import { inTextsOrder, realSearchData } from '../helpers/searchData';

const index = buildTextIndex(ALL_TEXTS_FIXTURE, inTextsOrder(ALL_TEXTS_FIXTURE));
const { dictionary } = realSearchData();

// Both lookups are exact, so nothing here turns on how long a term is. A
// fragment resolves to nothing because no word is spelled that way, and a short
// word resolves because one is.
describe('a fragment is not a word', () => {
  it('resolves a blank term to nothing at all', () => {
    // A prefix lookup resolves it to every lexeme there is, since every
    // dictionary spelling startsWith the empty string.
    expect(meaningsFor(dictionary, '')).toEqual([]);
    expect(
      versesFor(
        dictionary,
        meaningsFor(dictionary, '').flatMap((m) => m.keys),
      ).size,
    ).toBe(0);
  });

  it('resolves a single letter to nothing', () => {
    // Under a prefix lookup א offers 911 meanings covering 19,689 verses.
    expect(meaningsFor(dictionary, 'א')).toEqual([]);
  });

  it('still resolves a short word that really is a word', () => {
    const glosses = meaningsFor(dictionary, 'אל').map((m) => m.gloss);
    expect(glosses).toContain('god');
    expect(glosses).toContain('to');
  });

  it('still knows אב is father', () => {
    expect(meaningsFor(dictionary, 'אב').some((m) => m.gloss.includes('father'))).toBe(true);
  });

  it('leaves an ordinary three-letter word alone', () => {
    // search-dictionary.test.ts owns the list of readings.
    expect(meaningsFor(dictionary, 'עלה').map((m) => m.gloss)).toContain('ascend');
  });
});

describe('one language per term, not one per search', () => {
  // A term's own text decides which text it is looked for in, so an English
  // word beside a Hebrew one is not hunted for in the Hebrew.
  const found = (text: string): Set<string> => {
    const language = languageOf(TANAKH_LANGUAGES, addTerm([], text)[0]);
    return itemsForTerm(index, text, language, 'substring');
  };

  it('finds an English term in the English text', () => {
    expect(found('heaven').size).toBeGreaterThan(0);
  });

  it('finds a Hebrew term in the Hebrew text', () => {
    expect(found('אלהים').size).toBeGreaterThan(0);
  });

  it("names each language as the shell's verse texts do", () => {
    expect(TANAKH_LANGUAGES.map((l) => l.id)).toEqual([HEBREW, ENGLISH]);
  });
});
