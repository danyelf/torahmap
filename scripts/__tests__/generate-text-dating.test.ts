import { describe, expect, it } from 'vitest';
import { placeVerses, type SourceEntry } from '../generate-text-dating.ts';

const structure = { books: [{ name: 'Ruth', chapters: [3, 2, 1] }] };

const entry = (fields: Partial<SourceEntry>): SourceEntry => ({
  book: 'Ruth',
  chapters: 'all',
  verses: 'all',
  era: 'persian',
  note: 'a note',
  ...fields,
});

const eras = (...entries: SourceEntry[]) =>
  placeVerses(entries, structure).books.Ruth.map((chapter) => chapter.map((v) => v?.e ?? null));

describe('placeVerses', () => {
  it('places the chapters and verses an entry names, and leaves the rest empty', () => {
    expect(eras(entry({ chapters: '1,3' }))).toEqual([
      ['persian', 'persian', 'persian'],
      [null, null],
      ['persian'],
    ]);
    expect(eras(entry({ chapters: '1-2', verses: '2-end' }))).toEqual([
      [null, 'persian', 'persian'],
      [null, 'persian'],
      [null],
    ]);
  });

  it('lets the earlier era win an overlap, whichever entry comes first', () => {
    const whole = entry({ note: 'whole' });
    const poem = entry({ chapters: '1', verses: '1-2', era: 'pre_monarchic', note: 'poem' });
    for (const entries of [
      [whole, poem],
      [poem, whole],
    ]) {
      const { notes, books } = placeVerses(entries, structure);
      expect(books.Ruth[0].map((v) => [v?.e, notes[v!.n]])).toEqual([
        ['pre_monarchic', 'poem'],
        ['pre_monarchic', 'poem'],
        ['persian', 'whole'],
      ]);
    }
  });

  it('refuses two entries in one era for the same verse', () => {
    expect(() => eras(entry({}), entry({ chapters: '2', note: 'another' }))).toThrow();
  });

  it.each([
    ['era', { era: 'bronze_age' }],
    ['book', { book: 'Rut' }],
    ['chapter', { chapters: '4' }],
    ['verse', { chapters: '1', verses: '2-4' }],
    ['range', { verses: '*' }],
  ])('refuses a %s it does not know', (_, fields) => {
    expect(() => eras(entry(fields))).toThrow();
  });
});
