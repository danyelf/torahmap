// Other words of the same root, offered under a search term and added as terms of their own.

import { describe, it, expect } from 'vitest';
import { addTerm, MAX_TERMS, type SearchTerm } from '@torahmap/search';
import { meaningsFor, relatedMeanings, sameMeaning } from '../../src/search/dictionary.ts';
import { addRelated, chosenMeanings, isSearched } from '../../src/search/meanings.ts';
import { realSearchData } from '../helpers/searchData';

const { dictionary } = realSearchData();

const KING = ['MLK/@heb'];
const glosses = (keys: string[]) => relatedMeanings(dictionary, keys).map((m) => m.gloss);

describe('relatedMeanings', () => {
  it('lists the other words of the root, not the word itself', () => {
    const related = glosses(KING);
    expect(related).toContain('kingdom');
    expect(related).toContain('be king');
    expect(related).not.toContain('king');
  });

  it('keeps Hebrew and Aramaic apart', () => {
    const related = relatedMeanings(dictionary, KING);
    expect(related.every((m) => m.language === 'heb')).toBe(true);
  });

  it('keeps homographs apart', () => {
    expect(glosses(KING)).not.toContain('counsel');
  });

  it('puts the words found in most verses first', () => {
    const counts = relatedMeanings(dictionary, KING).map((m) => m.verseCount);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it('is empty for a word with no family', () => {
    expect(relatedMeanings(dictionary, ['>CR@heb'])).toEqual([]);
  });
});

describe('addRelated', () => {
  const kingdom = () => relatedMeanings(dictionary, KING).find((m) => m.gloss === 'kingdom')!;
  const start = (): SearchTerm[] => addTerm([], 'מלך');

  it('adds the word as a term of its own, in its own color, searching only that word', () => {
    const terms = addRelated(dictionary, start(), kingdom());
    expect(terms).toHaveLength(2);
    const [king, added] = terms;
    expect(added.mode).toBe('meanings');
    expect(added.colorIndex).not.toBe(king.colorIndex);
    const searched = chosenMeanings(dictionary, added);
    expect(searched).toHaveLength(1);
    expect(sameMeaning(searched[0], kingdom().keys)).toBe(true);
  });

  it('narrows the term when its spelling could be other words', () => {
    const beKing = relatedMeanings(dictionary, KING).find((m) => m.gloss === 'be king')!;
    const [, added] = addRelated(dictionary, start(), beKing);
    expect(meaningsFor(dictionary, added.text).length).toBeGreaterThan(1);
    expect(chosenMeanings(dictionary, added).map((m) => m.gloss)).toEqual(['be king']);
  });

  it('fills an empty row rather than adding below it', () => {
    const terms = addRelated(dictionary, addTerm(start(), ''), kingdom());
    expect(terms).toHaveLength(2);
  });

  it('marks the word as searched once added', () => {
    expect(isSearched(dictionary, start(), kingdom())).toBe(false);
    expect(isSearched(dictionary, addRelated(dictionary, start(), kingdom()), kingdom())).toBe(
      true,
    );
  });

  it('does not count a term that searches its letters rather than its forms', () => {
    const kingdomBySubstring = addTerm([], 'ממלכה').map((t) => ({ ...t, mode: 'substring' }));
    expect(isSearched(dictionary, kingdomBySubstring, kingdom())).toBe(false);
  });

  it('leaves a full palette as it is', () => {
    let full = start();
    while (full.length < MAX_TERMS) full = addTerm(full, `שלום${full.length}`);
    expect(addRelated(dictionary, full, kingdom())).toBe(full);
  });
});
