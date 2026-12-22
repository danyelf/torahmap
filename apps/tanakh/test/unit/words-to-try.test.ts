import { describe, expect, it } from 'vitest';
import { tanakhSearch } from '../../src/search/index.ts';
import { wordsToTry } from '../../src/search/wordsToTry.ts';
import { realSearchData } from '../helpers/searchData.ts';

const { files, index } = realSearchData();
const offered = (typed: string) => wordsToTry(index, typed);

describe('wordsToTry', () => {
  it('offers the name as the translation spells it', () => {
    expect(offered('Beersheba')).toContain('Beer-sheba');
    expect(offered('rebecca')).toContain('Rebekah');
    expect(offered('issac')).toContain('Isaac');
  });

  it('offers the Hebrew word a transliteration spells, before any name', () => {
    expect(offered('hineni')[0]).toBe('הנני');
    expect(offered('tzadik')[0]).toBe('צדיק');
    expect(offered('avraham')).toEqual(['אברהם', 'Abraham']);
  });

  it('reads a phrase as Hebrew words that stand together', () => {
    expect(offered("Be'er sheva")[0]).toBe('באר שבע');
  });

  it('offers nothing for Hebrew, a single letter, or a word like none in the text', () => {
    for (const typed of ['מזלו', 'a', '', '!!', 'homosexuality', 'YHWH'])
      expect(offered(typed), typed).toEqual([]);
  });

  it('offers only words a search finds', () => {
    for (const typed of ["Be'er sheva", 'rivkah', 'tzohar', 'vayigash', 'pinchas', 'messiah']) {
      expect(offered(typed), typed).not.toEqual([]);
      for (const search of offered(typed)) {
        const settings = tanakhSearch.tool.settingsFromUrl!({ search });
        expect(tanakhSearch.resultsFor(files, settings), search).not.toEqual([]);
      }
    }
  });
});
