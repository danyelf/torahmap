// The words of the service as its column shows them: a row for each quote, with a little of the
// siddur around it, and what is skipped between two rows.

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
  rows: Row[];
  /** Each stop's row; two stops that quote the same words share one. */
  rowOf: number[];
}

export function passageOf(file: ServiceFile): Passage {
  const words: Word[] = [];
  const starts = file.text.map(({ section, words: said }) => {
    const start = words.length;
    words.push(...said.map((word) => ({ word, section, quotes: null })));
    return start;
  });
  const quotes = file.lines.flatMap(({ text, places }, line) =>
    places.map(({ at, marked }) => {
      for (const m of marked) words[starts[text] + m].quotes = line;
      const near = marked.filter((m) => m >= at && m < at + QUOTE_WORDS);
      const pause = near.find(
        (m) => m >= at + LEAST_QUOTE - 1 && PAUSE.test(file.text[text].words[m]),
      );
      const last = pause ?? near.at(-1) ?? at;
      return { at: starts[text] + at, to: starts[text] + last + 1 };
    }),
  );

  const rows: Row[] = [];
  const rowOf = quotes.map(({ at, to }, stop) => {
    const after = rows.at(-1)?.end ?? 0;
    if (to <= after) return rows.length - 1;
    const quote = Math.max(after, at);
    const inSection = (w: number) => words[w]?.section === words[quote].section;
    let from = quote;
    while (from > Math.max(after, at - AROUND) && inSection(from - 1)) from--;
    const next = Math.max(to, quotes[stop + 1]?.at ?? words.length);
    let end = to;
    while (end < Math.min(to + AROUND, next) && inSection(end)) end++;
    return rows.push({ after, from, quote, quoteEnd: to, end }) - 1;
  });
  return { words, rows, rowOf };
}

/** How many words are skipped on the way to each stop. */
export const skippedBefore = ({ rows, rowOf }: Passage): number[] =>
  rowOf.map((row, stop) => (row === rowOf[stop - 1] ? 0 : rows[row].from - rows[row].after));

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
