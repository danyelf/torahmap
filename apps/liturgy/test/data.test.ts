import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseVerseId, verseIdOfRef } from '@torahmap/link/tanakh';
import { DAYS } from '../src/days.ts';
import { structureFile, textsFile, type Structure, type Texts } from '../src/data.ts';

const shipped = <T>(file: string): T =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as T;
const verses = shipped<Record<string, Record<string, Record<string, unknown>>>>('all-texts.json');

const verseExists = (ref: string): boolean => {
  const { book, chapter, verse } = parseVerseId(verseIdOfRef(ref))!;
  return verses[book]?.[chapter]?.[verse] !== undefined;
};

describe.each(DAYS)('the shipped $slug', ({ slug }) => {
  const structure = shipped<Structure>(structureFile(slug));
  const texts = shipped<Texts>(textsFile(slug));
  const squares = structure.services.flatMap((service) =>
    service.sections.flatMap((section) =>
      section.prayers.flatMap((prayer) => prayer.squares.map((square) => ({ service, square }))),
    ),
  );

  it('names its own day', () => {
    expect(structure.day).toBe(slug);
  });

  it('has unique square ids, each beginning with its service', () => {
    expect(new Set(squares.map((s) => s.square.id)).size).toBe(squares.length);
    for (const { service, square } of squares)
      expect(square.id).toMatch(new RegExp(`^${service.slug}\\.\\d+$`));
  });

  it('has Hebrew for every square but a reading, and for no other id', () => {
    const wanted = squares.filter((s) => !s.square.reading).map((s) => s.square.id);
    expect(Object.keys(texts.he).sort()).toEqual([...wanted].sort());
    for (const id of wanted) expect(texts.he[id]).not.toBe('');
  });

  it('points every square at a piece', () => {
    for (const { square } of squares) expect(texts.pieces[square.piece]).toBeDefined();
  });

  it('ends every piece’s reference in the number its link uses', () => {
    for (const { ref } of texts.pieces) expect(ref).toMatch(/ \d+$/);
  });

  it('counts repeats and days from 1 to 5, or neither', () => {
    for (const { square } of squares) {
      expect(square.repeats === undefined).toBe(square.days === undefined);
      for (const count of [square.repeats, square.days].filter((c) => c !== undefined)) {
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(5);
      }
    }
  });

  it('quotes only verses that are in the Tanakh', () => {
    for (const { square } of squares)
      for (const { ref } of square.sources ?? []) expect(verseExists(ref), ref).toBe(true);
  });
});
