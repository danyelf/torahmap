// The words of the service as its column shows them, sentence by sentence: whole around each quote,
// and the first words of what is skipped where that is long.

import type { ServiceFile } from '@torahmap/liturgy/animated/service.ts';

const PAUSE = /\.$/;
/** The most words in a row. */
const ROW_WORDS = 9;
/** Up to this many words show whole: of a quote, and of what is between two. */
const WHOLE = 25;
/** In a longer skip, the fewest words from one small row to the next in a section, how many of them
 *  a row shows, and the fewest one is worth. */
const SMALL_EVERY = 25;
const SMALL_WORDS = 4;
const LEAST_SMALL = 10;

export interface Word {
  word: string;
  section: string;
  /** Whether a sentence starts with it. */
  opens: boolean;
  /** The line of the file it quotes a verse in, if it does. */
  quotes: number | null;
}

/** Words by their number through the whole service, from the first up to `end`. */
interface Stretch {
  from: number;
  end: number;
}

export interface Row extends Stretch {
  /** Whether it stands for what is skipped. */
  small: boolean;
  /** Whether what it stands for goes on after its words. */
  more: boolean;
}

export interface Passage {
  words: Word[];
  /** The words each stop quotes, all of them. Two stops may share some. */
  quoted: number[][];
  rows: Row[];
  /** Where the column stands, in order: at the row each stop's quote starts in, and then the row
   *  its passage ends in, if that is far. Stops whose quotes start in one row share it. */
  halts: Halt[];
}

export interface Halt {
  stop: number;
  row: number;
}

/** Whether word `w` opens its section. */
export const opensSection = (words: readonly Word[], w: number): boolean =>
  words[w].section !== words[w - 1]?.section;

/** Cuts a stretch into some of up to `most` words: after a pause that leaves no word alone, else
 *  evenly. */
function cut(words: readonly Word[], { from, end }: Stretch, most: number): Stretch[] {
  const count = end - from;
  if (count <= most) return [{ from, end }];
  let at = Math.min(from + most, end - 2);
  while (at > from + 1 && !PAUSE.test(words[at - 1].word)) at--;
  if (at === from + 1) at = from + Math.ceil(count / Math.ceil(count / most));
  return [{ from, end: at }, ...cut(words, { from: at, end }, most)];
}

/** The sentences, a long one in parts. */
function sentencesOf(words: readonly Word[]): Stretch[] {
  const starts = words.flatMap(({ opens }, w) => (opens ? [w] : []));
  return starts.flatMap((from, i) =>
    cut(words, { from, end: starts[i + 1] ?? words.length }, WHOLE),
  );
}

/** The small rows for a long skip. One starts with each section, and with the first sentence to
 *  start `SMALL_EVERY` words or more after the last one did. */
function smallRows(words: readonly Word[], { from, end }: Stretch): Row[] {
  const rows: Row[] = [];
  for (let start = from; start < end;) {
    let next = start + 1;
    while (next < end && !opensSection(words, next)) next++;
    const sectionEnd = next;
    next = start + SMALL_EVERY;
    while (next < sectionEnd && !words[next].opens) next++;
    // Too few to start another with.
    if (sectionEnd - next < LEAST_SMALL) next = sectionEnd;
    // Too few to trail off from.
    let shown = next - start < LEAST_SMALL ? next : start + 1;
    while (shown < Math.min(next, start + SMALL_WORDS) && !words[shown].opens) shown++;
    rows.push({ from: start, end: shown, small: true, more: shown < next });
    start = next;
  }
  return rows;
}

export function passageOf(file: ServiceFile): Passage {
  const words: Word[] = [];
  let opens = true;
  const starts = file.text.map(({ section, words: said, ends }) => {
    const start = words.length;
    said.forEach((word, i) => {
      words.push({ word, section, opens, quotes: null });
      words[start + i].opens ||= opensSection(words, start + i);
      opens = ends.includes(i);
    });
    return start;
  });
  const quotes = file.lines.flatMap(({ text, places }, line) =>
    places.map(({ verses, at, marked }) => {
      const quoted = marked.map((m) => starts[text] + m);
      for (const w of quoted) words[w].quotes = line;
      return { at: starts[text] + at, words: quoted, verses: verses.length };
    }),
  );

  const sentences = sentencesOf(words);
  const sentenceOf = (w: number) => sentences.findIndex(({ end }) => w < end);
  const whole = new Set<number>();
  /** The last word of each stop's passage, where the column stands at that too. */
  const ends = quotes.map(({ at, words: quoted, verses }, stop) => {
    // Where the next quote starts, which may be inside this one.
    const next = quotes[stop + 1]?.at ?? words.length;
    const first = sentenceOf(at);
    const last = quoted.filter((w) => w < next).at(-1) ?? at;
    whole.add(first);
    if (last - at < WHOLE) for (let s = first; s <= sentenceOf(last); s++) whole.add(s);
    const end = quoted.at(-1) ?? at;
    const far = verses > 1 && end - sentences[first].end >= WHOLE;
    // The last stop has no hop, so no time to reach its end in.
    if (!far || end >= next || stop === quotes.length - 1) return null;
    whole.add(sentenceOf(end));
    return end;
  });

  const rows: Row[] = [];
  for (let s = 0; s < sentences.length;) {
    let after = s;
    while (after < sentences.length && !whole.has(after)) after++;
    const skipped = { from: sentences[s].from, end: sentences[after]?.from ?? words.length };
    if (skipped.end - skipped.from > WHOLE) {
      rows.push(...smallRows(words, skipped));
      s = after;
    } else {
      for (const sentence of sentences.slice(s, after + 1)) {
        for (const row of cut(words, sentence, ROW_WORDS)) {
          rows.push({ ...row, small: false, more: false });
        }
      }
      s = after + 1;
    }
  }
  const rowOf = (w: number) => rows.findIndex(({ from, end }) => from <= w && w < end);
  const halts = quotes.flatMap(({ at }, stop): Halt[] => {
    const end = ends[stop];
    return [at, ...(end === null ? [] : [end])].map((w) => ({ stop, row: rowOf(w) }));
  });
  return { words, quoted: quotes.map((quote) => quote.words), rows, halts };
}

/** How many words pass on the way to each halt. */
export const passedBefore = ({ rows, halts }: Passage): number[] =>
  halts.map(({ row }, i) => {
    const before = halts[i - 1]?.row;
    return row === before ? 0 : rows[row].from - (rows[before]?.end ?? 0);
  });
