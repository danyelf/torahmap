import { colorsOf } from '../helpers/termMarks';
import { describe, it, expect } from 'vitest';
import { buildDictionary, buildTextIndex, type LexiconFile } from '../../src/search/search';
import { searchTool } from '../../src/search/index';
import { settingsFromLink } from '@torahmap/shell/overlays/settings.ts';
import { dataFor } from '@torahmap/shell/dataFiles.ts';
import { createVerse, SAMPLE_LOADED } from '../helpers/fixtures';
import { inTextsOrder, searchDataFor } from '../helpers/searchData';
import { STRUCTURE_FILE, type VerseTexts } from '../../src/verseTexts';

const texts: VerseTexts = {
  Genesis: {
    1: {
      1: { he: 'קול גדול', en: 'a great voice' },
      2: { he: 'דבר אחר', en: 'another thing' },
    },
  },
};

/** A dictionary of one word, קול, filed under Genesis 1:2 alone. */
const lexicon: LexiconFile = {
  source: 'test',
  lexemes: [['QWL/', 'קוֹל', 'voice', 'subs', 'heb', 'קול', '']],
};
const forms = { 'קול': [0] };
const verseLexemes = { 'Genesis.1.2': [0] };

describe('what search builds from its files', () => {
  it('builds one text index per texts value', () => {
    const order = inTextsOrder(texts);
    expect(buildTextIndex(texts, order)).toBe(buildTextIndex(texts, order));
    expect(buildTextIndex({ ...texts }, order)).not.toBe(buildTextIndex(texts, order));
  });

  it("lists the verses in the structure's book order, whatever order the texts hold them in", () => {
    const shuffled: VerseTexts = {
      Exodus: { 1: { 1: { he: 'ב', en: 'b' } } },
      Genesis: { 1: { 1: { he: 'א', en: 'a' } } },
    };
    const index = buildTextIndex(shuffled, { books: [{ name: 'Genesis' }, { name: 'Exodus' }] });
    expect(index.entries.map((entry) => entry.id)).toEqual(['Genesis.1.1', 'Exodus.1.1']);
  });

  it('has no data for search until the structure is in', () => {
    const noStructure = new Map([...SAMPLE_LOADED].filter(([path]) => path !== STRUCTURE_FILE));
    expect(dataFor(searchTool, noStructure)).toBeNull();
    expect(dataFor(searchTool, SAMPLE_LOADED)).not.toBeNull();
  });

  it('builds one dictionary per set of files, whatever holds them', () => {
    const files = { lexicon, forms, verseLexemes };
    expect(buildDictionary({ ...files })).toBe(buildDictionary(files));
    expect(buildDictionary({ ...files, forms: { ...forms } })).not.toBe(buildDictionary(files));
  });
});

describe('one search over two dictionaries', () => {
  it('gives each dictionary its own answer', () => {
    const settings = settingsFromLink(searchTool, { search: 'קול' });
    const verses = [
      createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
    ];
    const unknown = searchDataFor(texts);
    const known = searchDataFor(texts, { lexicon, forms, verseLexemes });

    // Unknown to the dictionary the word finds nothing; known, it finds the
    // verses the dictionary files it under.
    expect(
      searchTool.pictureFor({
        items: verses,
        settings,
        data: unknown,
        focus: { hovered: null, pinned: null },
      }).colors,
    ).toEqual([null, null]);
    expect(
      searchTool.pictureFor({
        items: verses,
        settings,
        data: known,
        focus: { hovered: null, pinned: null },
      }).colors,
    ).toEqual([null, colorsOf('קול')[0]]);
    expect(
      searchTool.pictureFor({
        items: verses,
        settings,
        data: unknown,
        focus: { hovered: null, pinned: null },
      }).colors,
    ).toEqual([null, null]);
  });
});
