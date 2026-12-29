import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { passageOf, passedBefore, type Passage } from '../src/passage.ts';

const said = (name: string, count: number) => Array.from({ length: count }, (_, i) => name + i);
/** The words, with a pause after each of the ones `at` these places. */
const pausing = (words: string[], ...at: number[]) =>
  words.map((word, i) => (at.includes(i) ? `${word}.` : word));
const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

/** `verses` of them from the first, of chapter A unless `chapter` says. */
type Quote = [at: number, count: number, verses?: number, chapter?: string];

/** One part, whose lines hold these words, sentences that end at `ends`, and the quotes that start
 *  `at` and run for `count`. */
const serviceWith = (
  ...lines: { section?: string; words: string[]; ends?: number[]; quotes?: Quote[] }[]
): ServiceFile => ({
  parts: ['Part'],
  text: lines.map(({ section = 'one', words, ends = [] }) => ({ section, words, ends })),
  lines: lines.flatMap(({ quotes = [] }, text) =>
    quotes.length === 0
      ? []
      : [
          {
            part: 0,
            text,
            places: quotes.map(([at, count, verses = 1, chapter = 'A.1']) => ({
              verses: range(1, verses).map((verse) => `${chapter}.${verse}`),
              at,
              marked: range(at, count),
            })),
          },
        ],
  ),
});

/** The rows as a reader sees them, a small one in brackets and a psalm's number before its first. */
const show = ({ words, rows }: Passage) =>
  rows.map(({ from, end, small, more, psalm, dots }) => {
    if (dots) return '.'.repeat(dots);
    const text = words
      .slice(from, end)
      .map(({ word }) => word)
      .join(' ');
    if (psalm) return `${psalm}: ${text}`;
    return small ? `(${text}${more ? ' …' : ''})` : text;
  });
const row = (name: string, from: number, count: number) =>
  range(from, count)
    .map((i) => name + i)
    .join(' ');

describe('the rows', () => {
  it('start anew after each sentence, and hold a one-word sentence', () => {
    const service = serviceWith({ words: said('a', 8), ends: [2, 3], quotes: [[0, 8]] });
    expect(show(passageOf(service))).toEqual(['a0 a1 a2', 'a3', 'a4 a5 a6 a7']);
  });

  it('go on through a line of the siddur that ends mid-sentence, but not through a section', () => {
    const service = serviceWith(
      { words: said('a', 2) },
      { words: said('b', 3), quotes: [[0, 3]] },
      { section: 'two', words: said('c', 2) },
    );
    expect(show(passageOf(service))).toEqual(['a0 a1 b0 b1 b2', 'c0 c1']);
  });

  it('break a sentence too long for one at a pause, else evenly', () => {
    const rowsOf = (words: string[]) => show(passageOf(serviceWith({ words, quotes: [[0, 9]] })));
    expect(rowsOf(pausing(said('a', 12), 1, 4, 10))).toEqual([
      'a0 a1. a2 a3 a4.',
      'a5 a6 a7 a8 a9 a10. a11',
    ]);
    expect(rowsOf(said('a', 10))).toEqual([row('a', 0, 5), row('a', 5, 5)]);
    // A pause that would leave a word alone is passed over.
    expect(rowsOf(pausing(said('a', 10), 0, 8))).toEqual(['a0. a1 a2 a3 a4', 'a5 a6 a7 a8. a9']);
  });

  it('hold every word of up to 25 between two quotes, and are small where there are more', () => {
    const between = (count: number) =>
      show(
        passageOf(
          serviceWith({
            words: said('a', count + 6),
            ends: [2, count + 2],
            quotes: [
              [0, 3],
              [count + 3, 3],
            ],
          }),
        ),
      ).slice(1, -1);
    expect(between(25).join(' ')).toBe(row('a', 3, 25));
    expect(between(26)).toEqual([`(${row('a', 3, 4)} …)`]);
  });

  it('hold a short quote whole, between two long skips', () => {
    const service = serviceWith({ words: said('a', 100), ends: [39, 45, 52], quotes: [[40, 13]] });
    expect(show(passageOf(service))).toEqual([
      '(a0 a1 a2 a3 …)',
      row('a', 40, 6),
      row('a', 46, 7),
      '(a53 a54 a55 a56 …)',
    ]);
  });
});

describe('the small rows, for what is skipped', () => {
  /** Where each starts, in 100 skipped words with sentences that end at these places. */
  const starts = (...ends: number[]) =>
    passageOf(
      serviceWith(
        { words: said('a', 100), ends: [...ends, 99] },
        { words: ['q'], quotes: [[0, 1]] },
      ),
    )
      .rows.filter(({ small }) => small)
      .map(({ from }) => from);

  it('start with the first sentence that starts 25 words or more after the last one did', () => {
    expect(starts(23, 40)).toEqual([0, 41]);
    expect(starts(24)).toEqual([0, 25]);
    expect(starts(25)).toEqual([0, 26]);
    // And the next is counted from there.
    expect(starts(40, 64, 65)).toEqual([0, 41, 66]);
  });

  it('are one alone where no sentence starts later', () => {
    expect(starts(10)).toEqual([0]);
  });

  it('leave the last few words to the row above', () => {
    expect(starts(89)).toEqual([0, 90]);
    expect(starts(90)).toEqual([0]);
  });

  it('leave the last few words of a section to the row above too', () => {
    const service = serviceWith(
      { words: said('a', 35), ends: [29] },
      { section: 'two', words: said('b', 30) },
    );
    expect(show(passageOf(service))).toEqual(['(a0 a1 a2 a3 …)', '(b0 b1 b2 b3 …)']);
  });

  it('stop at the end of their sentence', () => {
    const service = serviceWith(
      { words: said('a', 60), ends: [1] },
      { words: ['q'], quotes: [[0, 1]] },
    );
    expect(show(passageOf(service))[0]).toBe('(a0 a1 …)');
  });

  it('hold all of a section of a few words', () => {
    const service = serviceWith(
      { words: said('a', 30) },
      { section: 'two', words: said('b', 9) },
      { section: 'three', words: said('c', 10) },
    );
    expect(show(passageOf(service)).slice(1)).toEqual([`(${row('b', 0, 9)})`, '(c0 c1 c2 c3 …)']);
  });

  it('start again at a section', () => {
    const passage = passageOf(
      serviceWith(
        { words: said('a', 30) },
        { section: 'two', words: said('b', 3) },
        { section: 'three', words: said('c', 3), quotes: [[0, 3]] },
      ),
    );
    expect(show(passage)).toEqual(['(a0 a1 a2 a3 …)', '(b0 b1 b2)', 'c0 c1 c2']);
  });
});

describe('a psalm said whole', () => {
  const psalm = (quote: Quote) =>
    show(passageOf(serviceWith({ words: said('a', 60), ends: [3, 9, 55], quotes: [quote] })));

  it('is its number, its first line, a dot for each verse skipped, and its last line', () => {
    expect(psalm([0, 60, 7, 'Psalms.8'])).toEqual(['8: a0 a1 a2 a3', '.....', 'a56 a57 a58 a59']);
  });

  it('shows the line after its heading too, where its first is only that', () => {
    expect(psalm([0, 60, 7, 'Psalms.19'])).toEqual([
      '19: a0 a1 a2 a3',
      'a4 a5 a6 a7 a8 a9',
      '....',
      'a56 a57 a58 a59',
    ]);
  });

  it('keeps the rows around it', () => {
    const service = serviceWith(
      { words: said('b', 4), ends: [3] },
      { words: said('a', 60), ends: [3, 55, 59], quotes: [[0, 60, 7, 'Psalms.8']] },
      { words: said('c', 40) },
    );
    expect(show(passageOf(service))).toEqual([
      'b0 b1 b2 b3',
      '8: a0 a1 a2 a3',
      '.....',
      'a56 a57 a58 a59',
      '(c0 c1 c2 c3 …)',
    ]);
  });

  it('may start inside a line of the service, after other verses', () => {
    expect(psalm([4, 56, 7, 'Psalms.8'])).toEqual([
      'a0 a1 a2 a3',
      '8: a4 a5 a6 a7 a8 a9',
      '.....',
      'a56 a57 a58 a59',
    ]);
  });

  it.each<[string, Quote]>([
    ['of its first two verses', [0, 60, 2, 'Psalms.8']],
    ['of another book', [0, 60, 7, 'Isaiah.8']],
  ])('is not a quote %s', (_, quote) => {
    expect(psalm(quote).join()).not.toMatch(/8:|\.\./);
  });

  it('is, in the service, all of its verses', () => {
    const read = (path: string) => JSON.parse(readFileSync(`public/data/${path}`, 'utf8'));
    const file: ServiceFile = read(SERVICE_FILE('shabbat-morning'));
    const books: { name: string; chapters: number[] }[] = read('tanakh-structure.json').books;
    const { chapters } = books.find(({ name }) => name === 'Psalms')!;
    const { rows, halts } = passageOf(file);
    const places = file.lines.flatMap((line) => line.places);
    const named = halts.filter(({ row }) => rows[row].psalm);
    expect(named).not.toEqual([]);
    for (const { stop, row } of named) {
      const chapter = rows[row].psalm!;
      expect(places[stop].verses, `Psalm ${chapter}`).toEqual(
        range(1, chapters[chapter - 1]).map((verse) => `Psalms.${chapter}.${verse}`),
      );
    }
  });
});

describe('where the column stands', () => {
  const haltsOf = (passage: Passage) =>
    passage.halts.map(({ stop, row }) => [stop, show(passage)[row]]);

  it('is the row a quote starts in, one row for two quotes that start in it', () => {
    const passage = passageOf(
      serviceWith({
        words: said('a', 15),
        ends: [4, 9],
        quotes: [
          [7, 5],
          [8, 2],
          [10, 5],
        ],
      }),
    );
    expect(haltsOf(passage)).toEqual([
      [0, row('a', 5, 5)],
      [1, row('a', 5, 5)],
      [2, row('a', 10, 5)],
    ]);
    expect(passage.quoted).toEqual([range(7, 5), range(8, 2), range(10, 5)]);
  });

  it('counts the words passed on the way to each', () => {
    const passage = passageOf(
      serviceWith({
        words: said('a', 60),
        ends: [6, 11, 49],
        quotes: [
          [7, 2],
          [9, 2],
          [50, 3],
        ],
      }),
    );
    expect(passedBefore(passage)).toEqual([7, 0, 38]);
  });

  describe('for a long quote of several verses', () => {
    const NEXT = { section: 'two', words: said('b', 3), quotes: [[0, 3]] satisfies Quote[] };
    const long = { words: said('a', 60), ends: [4, 30, 55] };

    it('is the row it ends in too', () => {
      const passage = passageOf(serviceWith({ ...long, quotes: [[0, 60, 5]] }, NEXT));
      expect(haltsOf(passage)).toEqual([
        [0, row('a', 0, 5)],
        [0, row('a', 56, 4)],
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
          [31, 4],
        ],
      ],
    ])('is not, where it %s', (_, quotes) => {
      const { halts } = passageOf(serviceWith({ ...long, quotes }, NEXT));
      expect(halts.map(({ stop }) => stop)).toEqual([...quotes, 0].map((_, stop) => stop));
    });
  });
});

describe('the words a stop quotes', () => {
  it('are all of them, numbered through the service', () => {
    const passage = passageOf(
      serviceWith({ words: said('a', 5) }, { words: said('b', 30), quotes: [[2, 20]] }),
    );
    expect(passage.quoted).toEqual([range(7, 20)]);
  });
});
