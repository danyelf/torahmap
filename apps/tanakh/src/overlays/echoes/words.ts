// How the Echoes overlay sees a verse: its words, and the stretches of them that are marked.

import { stripNikkud } from '@torahmap/hebrew';
import { memoByValue } from '@torahmap/utils';
import { type Parse, wordsBhsaParsed, wordsRead } from '../../search/dictionary.ts';
import type { LexemeId, LexiconFile } from '../../search/search.ts';

/** The parse and the lexicon, which together say what dictionary words a verse's words are. */
export interface Dictionary {
  parse: Parse;
  lexicon: LexiconFile;
}

// Dropped from the front of a word, so ויאמר matches יאמר. A word's last morpheme is its stem and
// is kept: אם "if" and כי are conjunctions too.
const ATTACHED = new Set(['conj', 'art']);

const attached = memoByValue(
  (lexicon: LexiconFile) =>
    new Set(lexicon.lexemes.flatMap((row, id) => (ATTACHED.has(row[3]) ? [id] : []))),
);

/**
 * Each printed word's lexemes, by where it starts in the verse, the attached "and" and "the"
 * dropped; null when the parse's words do not line up with this text.
 */
function lexemesByStart(
  { parse, lexicon }: Dictionary,
  verseKey: string,
  he: string,
): Map<number, LexemeId[]> | null {
  const parsed = parse.verses[verseKey];
  if (!parsed) return null;
  const [morphemes, counts] = parsed;
  const drop = attached(lexicon);
  const kept = (ids: LexemeId[]) => ids.filter((id, i) => i === ids.length - 1 || !drop.has(id));
  let at = 0;
  let last: LexemeId[] = [];
  // A word of no morphemes is a further part of the dictionary word before it, the קַיִן of
  // תּוּבַל קַיִן, so it is that word again.
  const perWord =
    parse.realigned[verseKey]?.map(kept) ??
    counts.map((n) => {
      if (n > 0) last = kept(morphemes.slice(at, at + n).map(([id]) => id));
      at += n;
      return last;
    });
  const printed = wordsBhsaParsed(he);
  if (printed.length !== perWord.length) return null;
  return new Map(printed.map(({ start }, i) => [start, perWord[i]]));
}

/**
 * A verse's words as Echoes matches them, one for each of `wordsRead`: the dictionary words each
 * is, so that two spellings or forms of a word match. A word the parse does not name keeps its
 * spelling, without points or accents.
 */
export function dictionaryWords(
  dictionary: Dictionary | null,
  verseKey: string,
  he: string,
): string[] {
  const named = dictionary && lexemesByStart(dictionary, verseKey, he);
  return wordsRead(he).map(({ word, start }) => {
    const ids = named?.get(start);
    return ids?.length ? ids.join('+') : stripNikkud(word);
  });
}

/** The flagged stretches of a verse's words, as start, end pairs (end excluded) in one list. */
function repeatedStretches(marks: boolean[]): number[] {
  const stretches: number[] = [];
  marks.forEach((marked, i) => {
    if (marked && !marks[i - 1]) stretches.push(i);
    if (marked && !marks[i + 1]) stretches.push(i + 1);
  });
  return stretches;
}

/**
 * The stretches of `verse` that sit in a run of at least `run` words some verse of `others` also
 * holds, in the form `repeatedStretches` gives.
 */
export function sharedStretches(verse: string[], others: string[][], run: number): number[] {
  const held = new Set(
    others.flatMap((other) =>
      Array.from({ length: Math.max(0, other.length - run + 1) }, (_, p) =>
        other.slice(p, p + run).join(' '),
      ),
    ),
  );
  const marks = verse.map(() => false);
  for (let p = 0; p + run <= verse.length; p++) {
    if (held.has(verse.slice(p, p + run).join(' '))) marks.fill(true, p, p + run);
  }
  return repeatedStretches(marks);
}
