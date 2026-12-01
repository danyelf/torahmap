// Meanings-mode search, exercised against the real generated lexeme index.
//
// The idea under test is a reading: one of the dictionary words a written form
// could be. עלה could be the verb "ascend", the noun "burnt-offering", the noun
// "leafage", and more. A meanings-mode search looks for all of them.

import { describe, it, expect } from 'vitest';
import { excerptForTerm, excerptOf } from '../helpers/excerpt';
import { findLexemesForWord, getLexeme } from '../../src/search/search';
import { addTerm, type SearchTerm } from '@torahmap/search';
import { meaningsOf, onlyMeaning, toggleMeaning } from '../../src/search/meanings.ts';
import { versesFor } from '../../src/search/dictionary.ts';
import { searchTool } from '../../src/search/index.ts';
import { stripNikkud } from '@torahmap/hebrew';

import { searchInMeaningsMode } from '../helpers/meaningsSearch';
import { realSearchData } from '../helpers/searchData';

const keys = (results: Array<{ id: string }>) => new Set(results.map((r) => r.id));

describe('Meanings-mode search over the lexeme index', () => {
  const { files, dictionary } = realSearchData();

  describe('resolving a written form to its readings', () => {
    it('finds the verb צחק "laugh"', () => {
      const readings = findLexemesForWord(dictionary, 'צחק');
      expect(readings).not.toBeNull();
      expect(readings!.map((id) => getLexeme(dictionary, id)!.gloss)).toContain('laugh');
    });

    it('finds both Isaac and "laugh" for יצחק, which is spelled alike', () => {
      const readings = findLexemesForWord(dictionary, 'יצחק')!;
      const glosses = readings.map((id) => getLexeme(dictionary, id)!.gloss);
      expect(glosses).toContain('Isaac');
      expect(glosses).toContain('laugh');
    });

    it('resolves a prefixed word straight from the table (בראשית)', () => {
      // The whole printed word is filed under its stem's lexeme; nothing here
      // notices the ב.
      const readings = findLexemesForWord(dictionary, 'בראשית');
      expect(readings).not.toBeNull();
      expect(readings!.map((id) => getLexeme(dictionary, id)!.gloss)).toEqual(['beginning']);
    });

    it('returns null for a form that is never printed (ובראשית)', () => {
      // ובראשית appears nowhere in the Tanakh. Stripping the ו would guess at a
      // word the reader cannot have copied off the page; null is the answer.
      expect(findLexemesForWord(dictionary, 'ובראשית')).toBeNull();
    });

    it('accepts a bare dictionary spelling that never stands alone (מלוכה)', () => {
      const readings = findLexemesForWord(dictionary, 'מלוכה');
      expect(readings).not.toBeNull();
      expect(readings!.map((id) => getLexeme(dictionary, id)!.gloss)).toContain('kingship');
    });

    it('returns null for something that is not a Hebrew word', () => {
      expect(findLexemesForWord(dictionary, 'קקקקקקק')).toBeNull();
    });

    it('reports a vocalized dictionary form for display', () => {
      const [first] = findLexemesForWord(dictionary, 'ברא')!;
      expect(getLexeme(dictionary, first)!.form).toBe('ברא');
      expect(getLexeme(dictionary, first)!.gloss).toBe('create');
    });
  });

  describe('searching', () => {
    it('finds every inflected form of a verb, not just the one typed', () => {
      // Genesis 1:3 has וַיֹּאמֶר; the search term is the bare verb.
      const results = keys(searchInMeaningsMode(files, 'אמר'));
      expect(results.has('Genesis.1.3')).toBe(true);
      expect(results.size).toBeGreaterThan(2000);
    });

    it('finds Genesis 19:14 when searching צחק (it has כִּמְצַחֵק)', () => {
      expect(keys(searchInMeaningsMode(files, 'צחק')).has('Genesis.19.14')).toBe(true);
    });

    it('marks a verse with every term that matched it', () => {
      const results = searchInMeaningsMode(files, 'צחק,יצחק');
      const gen1914 = results.find((r) => r.id === 'Genesis.19.14');
      expect(gen1914).toBeDefined();
      expect(gen1914!.matchingTerms.map((m) => m.termIndex).sort()).toEqual([0, 1]);
    });

    it('does not drag the Hebrew preposition על into a search for עלה', () => {
      // The Hebrew על "upon" is in 4,487 verses and cannot be written עלה, so
      // folding it in swamps the results. The Aramaic preposition can be
      // written עלה, is a word, and is worth 86 verses — that collision costs
      // far less than keeping it out.
      const readings = findLexemesForWord(dictionary, 'עלה')!;
      const prepositions = readings
        .map((id) => getLexeme(dictionary, id)!)
        .filter((l) => l.pos === 'prep');
      expect(prepositions.map((l) => l.language)).toEqual(['arc']);
      expect(readings.map((id) => getLexeme(dictionary, id)!.gloss)).toContain('ascend');

      const ascend = keys(searchInMeaningsMode(files, 'עלה'));
      const upon = keys(searchInMeaningsMode(files, 'על'));
      expect(ascend.size).toBeLessThan(upon.size / 2);
    });

    it('highlights the word that was typed, not another word sharing a reading', () => {
      // Genesis 19:28 has both עַל and עָלָה. A search for עלה must land on עלה.
      const [result] = searchInMeaningsMode(files, 'עלה').filter((r) => r.id === 'Genesis.19.28');
      expect(result).toBeDefined();
      const snippet = excerptOf(result, 'עלה', 'meanings', files)!;
      const matched = snippet.snippet.slice(snippet.matchStart, snippet.matchEnd);
      expect(stripNikkud(matched).replace(/[^א-ת]/g, '')).toBe('עלה');
    });

    it('highlights the word of the meaning chosen, not another reading of the spelling', () => {
      // Genesis 8:20: וַיַּעַל עֹלֹת — "and he offered burnt offerings".
      const [added] = addTerm([], 'עלה');
      const [term] = onlyMeaning([added], added.id, ['<LH/@heb']);
      const snippet = excerptForTerm({ id: 'Genesis.8.20' }, term, files)!;
      const matched = snippet.snippet.slice(snippet.matchStart, snippet.matchEnd);
      expect(stripNikkud(matched).replace(/[^א-ת]/g, '')).toBe('עלת');
    });

    it('highlights one word of a word repeated', () => {
      // Isaiah 6:3: קָדוֹשׁ ׀ קָדוֹשׁ ׀ קָדוֹשׁ
      const verse = { id: 'Isaiah.6.3' };
      const snippet = excerptOf(verse, 'קדוש', 'meanings', files)!;
      const matched = snippet.snippet.slice(snippet.matchStart, snippet.matchEnd);
      expect(stripNikkud(matched).replace(/[^א-ת]/g, '')).toBe('קדוש');
    });

    it('highlights both words of a name printed as two', () => {
      const [result] = searchInMeaningsMode(files, 'בית אל').filter(
        (r) => r.id === 'Genesis.28.19',
      );
      const snippet = excerptOf(result, 'בית אל', 'meanings', files)!;
      const matched = snippet.snippet.slice(snippet.matchStart, snippet.matchEnd);
      expect(
        stripNikkud(matched)
          .replace(/[^א-ת ]/g, ' ')
          .trim()
          .split(/\s+/),
      ).toEqual(['בית', 'אל']);
    });

    it('finds nothing for a word the dictionary does not know', () => {
      // ויאמר half typed.
      expect(searchInMeaningsMode(files, 'ויאמ')).toEqual([]);
    });
  });

  describe('a phrase, word by word', () => {
    const found = keys(searchInMeaningsMode(files, 'אלה תולדות'));

    it('finds every spelling of each word', () => {
      // תוֹלְדוֹת, תּוֹלְדֹת, תֹּלְדוֹת, תֹּלְדֹת
      for (const id of ['Genesis.2.4', 'Genesis.6.9', 'Genesis.36.1', 'Genesis.25.12']) {
        expect(found.has(id)).toBe(true);
      }
    });

    it('finds the words across a paseq', () => {
      // אֵ֣לֶּה ׀ תֹּלְד֣וֹת
      expect(found.has('Genesis.37.2')).toBe(true);
    });

    it('needs the words side by side', () => {
      // אֵ֣לֶּה מִשְׁפְּחֹ֧ת בְּנֵי־נֹ֛חַ לְתוֹלְדֹתָ֖ם
      expect(
        versesFor(dictionary, meaningsOf(dictionary, addTerm([], 'תולדות')[0])[0].keys),
      ).toContain('Genesis.10.32');
      expect(found.has('Genesis.10.32')).toBe(false);
    });

    it('needs them in the order typed', () => {
      expect(keys(searchInMeaningsMode(files, 'תולדות אלה')).has('Genesis.2.4')).toBe(false);
    });

    it('highlights each word of the phrase', () => {
      const snippet = excerptOf({ id: 'Genesis.25.12' }, 'אלה תולדות', 'meanings', files)!;
      const matched = snippet.snippet.slice(snippet.matchStart, snippet.matchEnd);
      expect(
        stripNikkud(matched)
          .replace(/[^א-ת ]/g, ' ')
          .trim()
          .split(/\s+/),
      ).toEqual(['ואלה', 'תלדת']);
    });
  });

  describe('the one-line summary', () => {
    const shown = (terms: SearchTerm[]) => {
      const [term] = searchTool.summary!({ terms }, files).terms!;
      return term.shown ?? term.text;
    };
    const [typed] = addTerm([], 'עלה');
    const rows = meaningsOf(dictionary, typed);

    it('shows the word typed while every meaning is searched', () => {
      expect(shown([typed])).toBe('עלה');
    });

    it('shows the form of the meaning a term is narrowed to', () => {
      const other = rows.find((m) => m.form !== rows[0].form)!;
      const text = shown(onlyMeaning([typed], typed.id, other.keys));
      expect(text).toContain(other.form);
      expect(text).not.toContain(rows[0].form);
    });

    it('still names a narrowed term by the word typed', () => {
      const terms = onlyMeaning([typed], typed.id, rows[1].keys);
      expect(searchTool.summary!({ terms }, files).terms![0].text).toBe('עלה');
    });

    it('shows each form when narrowed to two meanings', () => {
      const [first, second] = [...new Map(rows.map((m) => [m.form, m])).values()];
      const one = onlyMeaning([typed], typed.id, first.keys);
      const text = shown(toggleMeaning(dictionary, one, typed.id, second.keys));
      expect(text).toContain(first.form);
      expect(text).toContain(second.form);
    });
  });
});
