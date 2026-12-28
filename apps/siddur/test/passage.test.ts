import { describe, expect, it } from 'vitest';
import type { ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { passageOf, skippedBefore, skippedLines, type Passage } from '../src/passage.ts';

const said = (name: string, count: number) => Array.from({ length: count }, (_, i) => name + i);
const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

type Quote = [at: number, count: number, verses?: number];

/** One part, whose lines hold these words and the quotes that start `at` and run for `count`. */
const serviceWith = (
  ...lines: { section?: string; words: string[]; quotes?: Quote[] }[]
): ServiceFile => ({
  parts: ['Part'],
  text: lines.map(({ section = 'one', words }) => ({ section, words })),
  lines: lines.flatMap(({ quotes = [] }, text) =>
    quotes.length === 0
      ? []
      : [
          {
            part: 0,
            text,
            places: quotes.map(([at, count, verses = 1]) => ({
              verses: said('A', verses),
              at,
              marked: range(at, count),
            })),
          },
        ],
  ),
});

const show = ({ words, rows }: Passage) => {
  const from = (a: number, b: number) =>
    words
      .slice(a, b)
      .map(({ word }) => word)
      .join(' ');
  return rows.map((r) => [
    from(r.from, r.quote),
    from(r.quote, r.quoteEnd),
    from(r.quoteEnd, r.end),
  ]);
};

describe('the passage', () => {
  it('gives each quote a row, with a few words either side', () => {
    const passage = passageOf(serviceWith({ words: said('a', 30), quotes: [[10, 4]] }));
    expect(show(passage)).toEqual([['a7 a8 a9', 'a10 a11 a12 a13', 'a14 a15 a16']]);
    expect(skippedBefore(passage)).toEqual([7]);
  });

  it('starts the row at a quote that opens its section, and stays in the section', () => {
    const passage = passageOf(
      serviceWith(
        { words: said('a', 9) },
        { section: 'two', words: said('b', 4), quotes: [[0, 3]] },
        { section: 'three', words: said('c', 9) },
      ),
    );
    expect(show(passage)).toEqual([['', 'b0 b1 b2', 'b3']]);
  });

  it('cuts a long quote, sooner where the siddur pauses', () => {
    const words = said('a', 20);
    expect(show(passageOf(serviceWith({ words, quotes: [[0, 20]] })))[0][1]).toBe(
      'a0 a1 a2 a3 a4 a5',
    );
    const pausing = words.map((word, i) => (i === 1 || i === 3 ? `${word}.` : word));
    expect(show(passageOf(serviceWith({ words: pausing, quotes: [[0, 20]] })))[0][1]).toBe(
      'a0 a1. a2 a3.',
    );
  });

  it('never shows a word twice', () => {
    const passage = passageOf(
      serviceWith({
        words: said('a', 30),
        quotes: [
          [2, 4],
          [5, 4],
          [10, 3],
          [14, 2],
        ],
      }),
    );
    let end = 0;
    for (const row of passage.rows) {
      expect(row.after).toBe(end);
      const edges = [row.after, row.from, row.quote, row.quoteEnd, row.end];
      expect(edges).toEqual([...edges].sort((a, b) => a - b));
      expect(row.quoteEnd).toBeGreaterThan(row.quote);
      end = row.end;
    }
  });

  it('keeps two stops that quote the same words on one row, with nothing skipped between', () => {
    const passage = passageOf(
      serviceWith({
        words: said('a', 30),
        quotes: [
          [10, 4],
          [10, 4],
          [20, 2],
        ],
      }),
    );
    expect(passage.halts.map(({ row }) => row)).toEqual([0, 0, 1]);
    expect(passage.quoted).toEqual([range(10, 4), range(10, 4), range(20, 2)]);
    expect(skippedBefore(passage)[1]).toBe(0);
  });
});

describe('the words a stop quotes', () => {
  it('are all of them, past what its row shows, numbered through the service', () => {
    const passage = passageOf(
      serviceWith({ words: said('a', 5) }, { words: said('b', 30), quotes: [[2, 20]] }),
    );
    expect(passage.quoted).toEqual([range(7, 20)]);
  });
});

describe('a long quote of several verses', () => {
  const NEXT = { section: 'two', words: said('b', 9), quotes: [[0, 3]] satisfies Quote[] };
  const halts = (passage: Passage) =>
    passage.halts.map(({ stop, row }) => [stop, show(passage)[row][1]]);

  it('has a row for its end too, from its last pause', () => {
    const words = said('a', 60).map((word, i) => (i === 55 ? `${word}.` : word));
    const passage = passageOf(serviceWith({ words, quotes: [[0, 60, 5]] }, NEXT));
    expect(halts(passage)).toEqual([
      [0, 'a0 a1 a2 a3 a4 a5'],
      [0, 'a56 a57 a58 a59'],
      [1, 'b0 b1 b2'],
    ]);
  });

  it.each<[string, Quote[]]>([
    ['is a single verse', [[0, 60]]],
    ['is short', [[0, 20, 2]]],
    [
      'has the next quote inside it',
      [
        [0, 60, 5],
        [30, 4],
      ],
    ],
  ])('has none where it %s', (_, quotes) => {
    const { halts } = passageOf(serviceWith({ words: said('a', 60), quotes }, NEXT));
    expect(halts.map(({ stop }) => stop)).toEqual([...quotes, 0].map((_, stop) => stop));
  });
});

describe('the lines for what is skipped', () => {
  const { words } = passageOf(
    serviceWith({ words: said('a', 60) }, { section: 'two', words: said('b', 3) }),
  );

  it('show the first words of every 25, and say whether more follow', () => {
    expect(skippedLines(words, 0, 53)).toEqual([
      { from: 0, end: 4, more: true },
      { from: 25, end: 29, more: true },
      { from: 50, end: 53, more: false },
    ]);
  });

  it('start again at a new section', () => {
    expect(skippedLines(words, 55, 63)).toEqual([
      { from: 55, end: 59, more: true },
      { from: 60, end: 63, more: false },
    ]);
  });

  it('are none where nothing is skipped', () => {
    expect(skippedLines(words, 5, 5)).toEqual([]);
  });
});
