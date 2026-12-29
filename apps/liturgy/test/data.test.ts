import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseVerseId, verseIdOfRef } from '@torahmap/link/tanakh';
import { DAYS } from '../src/days.ts';
import {
  SAID_FILE,
  SENTENCES_FILE,
  VERSES_FILE,
  structureFile,
  textsFile,
  type QuotedVerses,
  type Said,
  type Sentences,
  type Structure,
  type Texts,
} from '../src/data.ts';
import { shapeOf, whenColor } from '../src/when.ts';

const shipped = <T>(file: string): T =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as T;
const said = shipped<Said>(SAID_FILE);
const sentences = shipped<Sentences>(SENTENCES_FILE);
const { days, quoted } = shipped<QuotedVerses>(VERSES_FILE);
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

  it('has each sentence counted as often as its squares say it', () => {
    const said = new Map<string, number>();
    for (const he of Object.values(texts.he)) said.set(he, (said.get(he) ?? 0) + 1);
    const at = sentences.days.indexOf(slug);
    const counted = sentences.sentences.flatMap(([he, counts]) =>
      counts[at] ? [[he, counts[at]] as const] : [],
    );
    expect(new Map(counted)).toEqual(said);
  });

  it('points every square at a piece', () => {
    for (const { square } of squares) expect(texts.pieces[square.piece]).toBeDefined();
  });

  it('ends every piece’s reference in the number its link uses', () => {
    for (const { ref } of texts.pieces) expect(ref).toMatch(/ \d+$/);
  });

  it('counts repeats from 1 to 5 and says where the sentence is said, or neither', () => {
    for (const { square } of squares) {
      expect(square.repeats === undefined).toBe(square.said === undefined);
      if (square.repeats === undefined) continue;
      expect(square.repeats).toBeGreaterThanOrEqual(1);
      expect(square.repeats).toBeLessThanOrEqual(5);
    }
  });

  it('is linked to only at squares that say the sentence', () => {
    const saidAt = new Map(squares.map(({ square }) => [square.id, square.said]));
    said.said.forEach((places, sentence) => {
      for (const [section, id] of places)
        if (said.sections[section].day === slug) expect(saidAt.get(id), id).toBe(sentence);
    });
  });

  it('lists its own day among those that say each of its sentences', () => {
    for (const { square } of squares) {
      if (square.said === undefined) continue;
      const days = said.said[square.said].map(([section]) => said.sections[section].day);
      expect(days, square.id).toContain(slug);
    }
  });

  it('quotes only verses that are in the Tanakh', () => {
    for (const { square } of squares)
      for (const { ref } of square.sources ?? []) expect(verseExists(ref), ref).toBe(true);
  });

  it('counts the same verses as its squares quote', () => {
    const quotes = new Set(squares.flatMap(({ square }) => square.sources ?? []).map((s) => s.ref));
    const counted = Object.keys(quoted).filter((ref) =>
      quoted[ref].some(([day]) => days[day] === slug),
    );
    expect(new Set(counted)).toEqual(quotes);
  });

  it('is linked to from each verse at the first square that quotes it', () => {
    const first = new Map<string, string>();
    for (const { square } of squares)
      for (const { ref } of square.sources ?? []) if (!first.has(ref)) first.set(ref, square.id);
    for (const [ref, places] of Object.entries(quoted))
      for (const [day, , id] of places)
        if (days[day] === slug) expect(id, ref).toBe(first.get(ref));
  });
});

it('marks squares of the shipped Yom Tov as on Shabbat, and others as not on Shabbat', () => {
  const { services } = shipped<Structure>(structureFile('yom-tov'));
  const marked = services
    .flatMap(({ sections }) => sections.flatMap(({ prayers }) => prayers))
    .flatMap(({ squares }) => squares)
    .filter(whenColor);
  expect(new Set(marked.map((square) => shapeOf(square, 'yom-tov')))).toEqual(
    new Set(['slant', undefined]),
  );
});
