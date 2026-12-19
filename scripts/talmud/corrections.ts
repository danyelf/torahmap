// Hand-written corrections to the Tanakh links the bundle places: the words a link sits on, and the
// verse where Wikisource names the wrong one.

import { verseId } from '@torahmap/link/tanakh';
import type {
  Citation,
  TalmudAmud,
  TalmudTractate,
  TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { amudIndex } from '@torahmap/talmud/data.ts';
import { amudName } from '@torahmap/talmud/layout.ts';

export const CORRECTIONS_FILE = 'scripts/talmud/citation-corrections.json';

export interface Correction {
  /** As the popup's title writes it: "Ketubot 8b:10". */
  segment: string;
  /** The verse the citation names, as readers write it: "Genesis 18:19". */
  verse: string;
  /** The verse meant, where Wikisource names the wrong one. */
  meant?: string;
  /** The words to link, without vowels. */
  words: string;
  /** Which place the words are, from 1, where they are in the segment more than once. */
  occurrence?: number;
}

/** A segment as the popup's title writes it, read: "Bava Batra 25b:8". */
export function place(name: string): {
  tractate: string;
  daf: number;
  amud: 'a' | 'b';
  segment: number;
} {
  const match = /^(.+) (\d+)([ab]):(\d+)$/.exec(name);
  if (!match) throw new Error(`Not a segment: ${name}`);
  return {
    tractate: match[1],
    daf: Number(match[2]),
    amud: match[3] as 'a' | 'b',
    segment: Number(match[4]) - 1,
  };
}

/** The name `place` reads, of a tractate's `segment` of its amud at `ai`. */
export function segmentName(tractate: TalmudTractate, ai: number, segment: number): string {
  return `${tractate.name} ${amudName(tractate.amudim[ai])}:${segment + 1}`;
}

/** A verse as readers write it, as a verse id: "I Kings 7:40" is "I.Kings.7.40". */
export function verseOf(ref: string): string {
  const match = /^(.+) (\d+):(\d+)$/.exec(ref);
  if (!match) throw new Error(`Not a verse: ${ref}`);
  return verseId(match[1], Number(match[2]), Number(match[3]));
}

const POINTS = /[\u0591-\u05C7]/;
const GERESH = /[׳']/;
// What parts words: spaces, the maqaf, and quote marks (מ״לא is מ and לא).
const PARTS = /[\s־״"]/;

/**
 * Each place `words` are in `text`, compared by letter with points and punctuation ignored, from the
 * start of a word to the end of one. The place ends on a geresh only where `words` do, as ה׳ and
 * וגו׳ do: one after other words closes a quote in ׳…׳.
 */
export function wordsAt(text: string, words: string): { start: number; end: number }[] {
  // The text's letters, one space between words, and where each letter is in the text.
  let letters = ' ';
  const at: number[] = [-1];
  for (let i = 0; i < text.length; i++) {
    if (/[א-ת]/.test(text[i])) {
      letters += text[i];
      at.push(i);
    } else if (PARTS.test(text[i]) && !letters.endsWith(' ')) {
      letters += ' ';
      at.push(i);
    }
  }
  letters += ' ';
  const sought = ` ${words
    .replace(/[^א-ת\s]/g, '')
    .trim()
    .replace(/\s+/g, ' ')} `;
  const found: { start: number; end: number }[] = [];
  for (let f = letters.indexOf(sought); f >= 0; f = letters.indexOf(sought, f + 1)) {
    let end = at[f + sought.length - 2] + 1;
    while (POINTS.test(text[end] ?? '')) end++;
    if (GERESH.test(words.trim().at(-1)!) && GERESH.test(text[end] ?? '')) end++;
    found.push({ start: at[f + 1], end });
  }
  return found;
}

/**
 * A tractate's citations with `corrections` made: each moves the link of its verse in its segment
 * onto its words, and to the verse meant. Fails, naming the entry, where the segment has no link of
 * that verse, or two, or the words are not in it, or are there more than once and `occurrence` does
 * not say which; and, naming the segment, where links then overlap.
 */
export function corrected(
  tractate: string,
  firstAmud: Pick<TalmudAmud, 'daf' | 'amud'>,
  amudim: readonly (readonly string[])[],
  citations: TalmudTractateText['citations'],
  corrections: readonly Correction[],
): TalmudTractateText['citations'] {
  const out: TalmudTractateText['citations'] = structuredClone(citations);
  const touched = new Map<string, Citation[]>();
  for (const entry of corrections) {
    const p = place(entry.segment);
    if (p.tractate !== tractate) continue;
    function fail(why: string): never {
      throw new Error(`${CORRECTIONS_FILE}: ${entry.segment}, ${entry.verse}: ${why}`);
    }
    const ai = amudIndex(p.daf, p.amud, firstAmud);
    const text = amudim[ai]?.[p.segment] ?? fail('no such segment');
    const verse = verseOf(entry.verse);
    const shown = out[ai]?.[p.segment] ?? [];
    const of = shown.filter((c) => c.verse === verse);
    if (of.length !== 1) fail(of.length ? 'two links of that verse' : 'no link of that verse');
    const found = wordsAt(text, entry.words);
    if (!found.length) fail(`no "${entry.words}" in the segment`);
    if (found.length > 1 && !entry.occurrence) {
      fail(`"${entry.words}" is there ${found.length} times; set "occurrence"`);
    }
    const { start, end } = found[(entry.occurrence ?? 1) - 1] ?? fail(`no such occurrence`);
    const moved: Citation = { start, end, verse: entry.meant ? verseOf(entry.meant) : verse };
    out[ai][p.segment] = shown.map((c) => (c === of[0] ? moved : c));
    touched.set(entry.segment, out[ai][p.segment]);
  }
  for (const [segment, shown] of touched) {
    shown.sort((a, b) => a.start - b.start || a.end - b.end);
    if (shown.some((c, i) => i > 0 && c.start < shown[i - 1].end)) {
      throw new Error(`${CORRECTIONS_FILE}: ${segment}: links overlap`);
    }
  }
  return out;
}
