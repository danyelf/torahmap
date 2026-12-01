// Search and the highlighter answer "does this match?" through one shared rule.
// Each case below is one a rule of their own would make them disagree on.

import { describe, it, expect, beforeEach } from 'vitest';
import { excerptOf } from '../helpers/excerpt';
import { searchTool as overlay } from '../../src/search/index.ts';
import { hostOverlay } from '../helpers/overlayHost';
import { createVerse } from '../helpers/fixtures';
import { searchDataFor, versesForTerm } from '../helpers/searchData';
import { textIndexOf } from '../../src/search/data';
import { english, matchRanges } from '@torahmap/search';
import { hebrew } from '@torahmap/hebrew';
import type { VerseTexts } from '../../src/verseTexts';
import { setTermText } from '@torahmap/search';

const GENESIS_1_1 = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';

const LEVITICUS_1_1 =
  'וַיִּקְרָ֖א אֶל־מֹשֶׁ֑ה וַיְדַבֵּ֤ר יְהֹוָה֙ אֵלָ֔יו מֵאֹ֥הֶל מוֹעֵ֖ד לֵאמֹֽר׃';

const texts: VerseTexts = {
  Genesis: {
    '1': { '1': { he: GENESIS_1_1, en: 'In the beginning God created heaven and earth' } },
  },
  Leviticus: {
    '1': { '1': { he: LEVITICUS_1_1, en: 'The LORD called to Moses and spoke to him' } },
  },
};

const data = searchDataFor(texts);
const index = textIndexOf(data);
const searchOverlay = hostOverlay(overlay, searchDataFor({}));

function marked(text: string, language: 'he' | 'en'): string[] {
  const fragment = searchOverlay.highlightItemText(createVerse(), text, language);
  const host = document.createElement('div');
  host.appendChild(typeof fragment === 'string' ? document.createTextNode(fragment) : fragment);
  return [...host.innerHTML.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map((m) => m[1]);
}

describe('the search and the highlighter agree', () => {
  beforeEach(() => {
    searchOverlay.setData(data);
  });

  it('on a term typed with a plain letter where the verse has a final form', () => {
    // הארצ as typed; the verse writes הארץ. Folding makes them one spelling.
    expect(versesForTerm(index, 'הארצ', 'he', 'word').size).toBe(1);

    searchOverlay.restore({ search: 'הארצ', mode: 'w' });
    expect(marked(GENESIS_1_1, 'he').map((m) => m.replace(/[^א-ת]/g, ''))).toEqual(['הארץ']);
  });

  it('on the last word of a verse, which carries the sof pasuq', () => {
    expect(versesForTerm(index, 'הארץ', 'he', 'word').size).toBe(1);

    searchOverlay.restore({ search: 'הארץ', mode: 'w' });
    expect(marked(GENESIS_1_1, 'he')).toHaveLength(1);
  });

  it('on a phrase', () => {
    expect(versesForTerm(index, 'וידבר יהוה', 'he', 'word').size).toBe(1);

    searchOverlay.restore({ search: 'וידבר יהוה', mode: 'w' });
    expect(marked(LEVITICUS_1_1, 'he').map((m) => m.replace(/[^א-ת ]/g, ''))).toEqual([
      'וידבר יהוה',
    ]);
  });

  it('on a term typed with a space after it', () => {
    // The search trims the term, so ויקר finds ויקרא as a substring.
    searchOverlay.restore({ search: 'ויקר', mode: 's' });
    searchOverlay.change((s) => ({ ...s, terms: setTermText(s.terms, s.terms[0].id, 'ויקר ') }));
    expect(marked(LEVITICUS_1_1, 'he').map((m) => m.replace(/[^א-ת]/g, ''))).toEqual(['ויקר']);
  });

  it('on where the result row centers a phrase', () => {
    const result = { id: 'Leviticus.1.1' };
    const { snippet, matchStart, matchEnd } = excerptOf(result, 'וידבר יהוה', 'word', data)!;
    expect(snippet.slice(matchStart, matchEnd).replace(/[^א-ת ]/g, '')).toBe('וידבר יהוה');
  });

  it('on where the result row centers a phrase cut off mid-word, in substring mode', () => {
    const result = { id: 'Leviticus.1.1' };
    const { snippet, matchStart, matchEnd } = excerptOf(result, 'וידבר יהו', 'substring', data)!;
    expect(snippet.slice(matchStart, matchEnd).replace(/[^א-ת ]/g, '')).toBe('וידבר יהו');
  });
});

describe('where a term matches', () => {
  const folded = (text: string) => hebrew().fold(text);

  it('finds a Hebrew word only as a whole word', () => {
    const haystack = folded('אלהים ואלהים');
    expect(
      matchRanges(haystack, folded('אלהים'), { mode: 'word', language: hebrew() }),
    ).toHaveLength(1);
    expect(
      matchRanges(haystack, folded('אלהים'), { mode: 'substring', language: hebrew() }),
    ).toHaveLength(2);
  });

  it('finds a Hebrew phrase as whole words', () => {
    const haystack = folded('וַיְדַבֵּר יְהוָה אֶל־מֹשֶׁה');
    const find = (term: string) =>
      matchRanges(haystack, folded(term), { mode: 'word', language: hebrew() });
    expect(find('וידבר יהוה')).toEqual([{ start: 0, end: 10 }]);
    expect(find('אל משה')).toHaveLength(1); // written with a maqaf
    expect(find('דבר יהוה')).toEqual([]); // the phrase starts inside a word
  });

  it('finds a phrase across any run of separators', () => {
    const haystack = folded('וַיֹּ֨אמֶר אֵלָ֜יו בָּלָ֗ק (לך) [לְכָה־]נָּ֨א אִתִּ֜י');
    const find = (term: string) =>
      matchRanges(haystack, folded(term), { mode: 'word', language: hebrew() }).map(
        ({ start, end }) => haystack.slice(start, end),
      );
    expect(find('לכה נא')).toEqual(['לכה ]נא']);
    expect(find('לכה  נא')).toEqual(['לכה ]נא']); // typed with two spaces
    expect(find('כה נא')).toEqual([]);
  });

  it('finds a phrase across a paseq or a bracket in substring mode too', () => {
    const find = (verse: string, term: string) => {
      const haystack = folded(verse);
      return matchRanges(haystack, folded(term), { mode: 'substring', language: hebrew() }).map(
        ({ start, end }) => haystack.slice(start, end),
      );
    };
    // Genesis 37:2 and Numbers 23:13, as Sefaria prints them.
    const GENESIS_37_2 = 'אֵ֣לֶּה ׀ תֹּלְד֣וֹת יַעֲקֹ֗ב יוֹסֵ֞ף';
    const NUMBERS_23_13 = 'וַיֹּ֨אמֶר אֵלָ֜יו בָּלָ֗ק (לך) [לְכָה־]נָּ֨א אִתִּ֜י';
    expect(find(GENESIS_37_2, 'אלה תלדות')).toEqual(['אלה   תלדות']);
    expect(find(GENESIS_37_2, 'לה תלד')).toEqual(['לה   תלד']); // cut off mid-word
    expect(find(GENESIS_37_2, 'אלה יעקב')).toEqual([]); // a word between
    expect(find(NUMBERS_23_13, 'לכה נא')).toEqual(['לכה ]נא']);
  });

  it('keeps a break typed at either end of a substring', () => {
    const haystack = folded('אֱלֹהִים אֶל־מֹשֶׁה');
    const find = (term: string) =>
      matchRanges(haystack, folded(term), { mode: 'substring', language: hebrew() }).map(
        ({ start, end }) => haystack.slice(start, end),
      );
    expect(find('אל')).toHaveLength(2);
    expect(find('אל־')).toEqual(['אל']); // not the start of אלהים
    expect(find('־משה')).toEqual(['משה']);
  });

  it('takes the brackets around a written and a read form as word edges', () => {
    const find = (verse: string, term: string) => {
      const haystack = folded(verse);
      return matchRanges(haystack, folded(term), { mode: 'word', language: hebrew() }).map(
        ({ start, end }) => haystack.slice(start, end),
      );
    };
    // Genesis 30:11 and Numbers 23:13, as Sefaria prints them.
    const GENESIS_30_11 = 'וַתֹּ֥אמֶר לֵאָ֖ה (בגד) [בָּ֣א גָ֑ד] וַתִּקְרָ֥א אֶת־שְׁמ֖וֹ גָּֽד׃';
    const NUMBERS_23_13 = 'וַיֹּ֨אמֶר אֵלָ֜יו בָּלָ֗ק (לך) [לְכָה־]נָּ֨א אִתִּ֜י';
    expect(find(GENESIS_30_11, 'בגד')).toEqual(['בגד']);
    expect(find(GENESIS_30_11, 'גד')).toEqual(['גד', 'גד']);
    expect(find(NUMBERS_23_13, 'נא')).toEqual(['נא']);
  });

  it('treats English punctuation as a word boundary, which splitting on spaces would not', () => {
    const ranges = matchRanges('in the beginning, god', 'beginning', {
      mode: 'word',
      language: english,
    });
    expect(ranges).toEqual([{ start: 7, end: 16 }]);
  });

  it('does not read a term as a pattern', () => {
    expect(matchRanges('a.c abc', 'a.c', { mode: 'substring', language: english })).toEqual([
      { start: 0, end: 3 },
    ]);
  });

  it('stops at the limit, for callers that only ask whether there is a match', () => {
    expect(
      matchRanges('aaaa', 'a', { mode: 'substring', language: english, limit: 1 }),
    ).toHaveLength(1);
  });
});
