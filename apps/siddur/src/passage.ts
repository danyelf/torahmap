// The words of the service as its column shows them: a row for each quote, with a little of the
// siddur around it, and another for the end of a long one; and what is skipped between two rows.

import type { ServiceFile } from '@torahmap/liturgy/animated/service.ts';

// The most words of a quote that show, and of the siddur before and after it.
const QUOTE_WORDS = 6;
const AROUND = 3;
// The siddur's own pause ends a quote sooner, once this many of its words show.
const LEAST_QUOTE = 3;
const PAUSE = /[.:,]$/;
/** Each of these many skipped words has a line of its own, which shows the first few. */
const LINE_EVERY = 25;
const LINE_WORDS = 4;
/** A quote with more words than this after its row has another row for its end. */
const LONG_QUOTE = 25;

export interface Word {
  word: string;
  section: string;
  /** The line of the file it quotes a verse in, if it does. */
  quotes: number | null;
}

/** Words are numbered through the whole service; each stretch ends before the next one starts. */
export interface Row {
  /** Where the row before it ends: from there to `from` is skipped. */
  after: number;
  from: number;
  quote: number;
  quoteEnd: number;
  end: number;
}

export interface Passage {
  words: Word[];
  /** The words each stop quotes, all of them. Two stops may share some. */
  quoted: number[][];
  rows: Row[];
  /** Where the column stands, in order: at each stop's row, and then at the row its passage ends
   *  in, if that has its own. Two stops that quote the same words share a row. */
  halts: Halt[];
}

export interface Halt {
  stop: number;
  row: number;
}

export function passageOf(file: ServiceFile): Passage {
  const words: Word[] = [];
  const starts = file.text.map(({ section, words: said }) => {
    const start = words.length;
    words.push(...said.map((word) => ({ word, section, quotes: null })));
    return start;
  });
  const quotes = file.lines.flatMap(({ text, places }, line) =>
    places.map(({ verses, at, marked }) => {
      for (const m of marked) words[starts[text] + m].quotes = line;
      const near = marked.filter((m) => m >= at && m < at + QUOTE_WORDS);
      const pause = near.find(
        (m) => m >= at + LEAST_QUOTE - 1 && PAUSE.test(file.text[text].words[m]),
      );
      const last = pause ?? near.at(-1) ?? at;
      const start = starts[text];
      return {
        at: start + at,
        to: start + last + 1,
        words: marked.map((m) => start + m),
        whole: start + (marked.at(-1) ?? last) + 1,
        verses: verses.length,
      };
    }),
  );

  /** Where the last words of a quote that ends at `end` start: after a pause, if there is one. */
  const lastWords = (end: number) => {
    const first = end - QUOTE_WORDS;
    for (let w = end - LEAST_QUOTE; w > first; w--) if (PAUSE.test(words[w - 1].word)) return w;
    return first;
  };

  const rows: Row[] = [];
  const addRow = (at: number, to: number, before: number): number => {
    const after = rows.at(-1)?.end ?? 0;
    if (to <= after) return rows.length - 1;
    const quote = Math.max(after, at);
    const inSection = (w: number) => words[w]?.section === words[quote].section;
    let from = quote;
    while (from > Math.max(after, at - AROUND) && inSection(from - 1)) from--;
    let end = to;
    while (end < Math.min(to + AROUND, Math.max(to, before)) && inSection(end)) end++;
    return rows.push({ after, from, quote, quoteEnd: to, end }) - 1;
  };
  const halts = quotes.flatMap(({ at, to, whole, verses }, stop): Halt[] => {
    // Where the next stop's quote starts, which may be inside this one.
    const next = quotes[stop + 1]?.at ?? words.length;
    const start = { stop, row: addRow(at, to, next) };
    // The last stop has no hop, so no time to reach its end in.
    const long = verses > 1 && whole - to > LONG_QUOTE && whole <= next && stop < quotes.length - 1;
    return long ? [start, { stop, row: addRow(lastWords(whole), whole, next) }] : [start];
  });
  return { words, quoted: quotes.map((quote) => quote.words), rows, halts };
}

/** How many words are skipped on the way to each halt. */
export const skippedBefore = ({ rows, halts }: Passage): number[] =>
  halts.map(({ row }, i) => (row === halts[i - 1]?.row ? 0 : rows[row].from - rows[row].after));

/** Whether word `w` opens its section. */
export const opensSection = (words: readonly Word[], w: number): boolean =>
  words[w].section !== words[w - 1]?.section;

/** The lines for the words skipped from `from` up to `to`: the words each shows, and whether more
 *  follow them. */
export function skippedLines(
  words: readonly Word[],
  from: number,
  to: number,
): { from: number; end: number; more: boolean }[] {
  const lines: ReturnType<typeof skippedLines> = [];
  for (let at = from; at < to;) {
    let stop = at + 1;
    while (stop < Math.min(to, at + LINE_EVERY) && !opensSection(words, stop)) stop++;
    const end = Math.min(stop, at + LINE_WORDS);
    lines.push({ from: at, end, more: end < stop });
    at = stop;
  }
  return lines;
}
