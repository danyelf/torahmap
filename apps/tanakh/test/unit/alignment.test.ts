import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verseId } from '@torahmap/link/tanakh';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';
import { ALIGNMENT_FILE, englishWords, translate, type Alignment } from '../../src/alignment';
import { wordsRead } from '../../src/search/dictionary';
import { TEXTS_FILE, type VerseTexts } from '../../src/verseTexts';

const text = {
  he: 'סֵפֶר אָדָם בְּרֹא אָדָם אֹתוֹ',
  en: 'The record of Adam’s line.—God created humankind;',
};
const alignment: Alignment = { v: [[0, 1], [2, 3], [6], [7], []] };

const at = (whole: string, part: string, from = 0) => {
  const start = whole.indexOf(part, from);
  return { start, end: start + part.length };
};
const read = (whole: string, ranges: { start: number; end: number }[]) =>
  ranges.map(({ start, end }) => whole.slice(start, end));

describe('the words of a translation', () => {
  it('keeps a possessive in its word, and divides at a dash', () => {
    expect(englishWords(text.en).map(({ word }) => word)).toEqual([
      'The',
      'record',
      'of',
      'Adam’s',
      'line',
      'God',
      'created',
      'humankind',
    ]);
  });
});

describe('translating a marked stretch', () => {
  it('gives the English words a Hebrew word becomes, one range to a word', () => {
    const ranges = translate(alignment, 'v', text, HEBREW, [at(text.he, 'אָדָם')]);
    expect(read(text.en, ranges)).toEqual(['of', 'Adam’s']);
  });

  it('gives the whole word for a hit on part of one', () => {
    const ranges = translate(alignment, 'v', text, ENGLISH, [at(text.en, 'Adam')]);
    expect(ranges).toEqual([at(text.he, 'אָדָם')]);
  });

  it('tells two occurrences of a word apart', () => {
    const ranges = translate(alignment, 'v', text, ENGLISH, [at(text.en, 'humankind')]);
    expect(ranges).toEqual([at(text.he, 'אָדָם', 8)]);
  });

  it('gives nothing for a word left untranslated, or a verse the file does not fit', () => {
    expect(translate(alignment, 'v', text, HEBREW, [at(text.he, 'אֹתוֹ')])).toEqual([]);
    expect(translate(alignment, 'w', text, HEBREW, [at(text.he, 'אָדָם')])).toEqual([]);
    expect(translate({ v: [[0]] }, 'v', text, HEBREW, [at(text.he, 'אָדָם')])).toEqual([]);
    expect(translate(null, 'v', text, HEBREW, [at(text.he, 'אָדָם')])).toEqual([]);
  });
});

describe('the shipped alignment', () => {
  const shipped = (file: string) =>
    JSON.parse(readFileSync(join(import.meta.dirname, '../../../../public/data', file), 'utf8'));

  it('fits every verse: an entry per Hebrew word, each naming English words the verse has', () => {
    const texts = shipped(TEXTS_FILE) as VerseTexts;
    const file = shipped(ALIGNMENT_FILE) as Alignment;
    const misfits: string[] = [];
    for (const [book, chapters] of Object.entries(texts))
      for (const [chapter, verses] of Object.entries(chapters))
        for (const [verse, { he, en }] of Object.entries(verses)) {
          const id = verseId(book, Number(chapter), Number(verse));
          const words = englishWords(en).length;
          if (
            file[id]?.length !== wordsRead(he).length ||
            file[id].some((ws) => ws.some((w) => !(w >= 0 && w < words)))
          )
            misfits.push(id);
        }
    expect(misfits).toEqual([]);
  });
});
