// The echoes file: for each verse, the verses anywhere in the Tanakh that share a run of words
// with it. Free of the page, so the script that writes the file can use it too.

import { ECHO_WORDS } from '@torahmap/overlay-catalog';
import { memoByValue } from '@torahmap/utils';

export const ECHOES_FILE = 'overlays/echoes/echoes.json';

/** The shortest run of words that makes two verses echoes, and the longest the file tells apart. */
export const MIN_WORDS = Number(ECHO_WORDS[0]);
export const MAX_WORDS = Number(ECHO_WORDS[ECHO_WORDS.length - 1]);

/**
 * Verse position → the later verses it shares a run with, as pairs of position and the words in
 * the longest run the two share (at most MAX_WORDS), in one list, by position. A position counts
 * verses from Genesis 1:1 in the order of the verse texts file (books, then chapters, then
 * verses). Each pair is listed once, under its earlier verse; a verse with none is left out.
 */
export type EchoesFile = Record<string, number[]>;

/** Every pair, listed under both its verses. */
const bothWays = memoByValue((file: EchoesFile) => {
  const pairs = new Map<number, [other: number, words: number][]>();
  const add = (verse: number, other: number, words: number) => {
    if (!pairs.has(verse)) pairs.set(verse, []);
    pairs.get(verse)!.push([other, words]);
  };
  for (const [verse, list] of Object.entries(file)) {
    for (let i = 0; i < list.length; i += 2) {
      add(Number(verse), list[i], list[i + 1]);
      add(list[i], Number(verse), list[i + 1]);
    }
  }
  return pairs;
});

/** The verses at `position` shares a run of at least `words` words with, each with its longest run. */
export function echoesAt(
  file: EchoesFile,
  position: number,
  words: number,
): [other: number, words: number][] {
  return (bothWays(file).get(position) ?? []).filter(([, shared]) => shared >= words);
}

// The verses a run of parallel verses may skip on either side between one pair and the next. At 2 the
// run from Isaiah 36:1 stops at once, since II Kings 18:14-16 are not in Isaiah; at 5 Jeremiah 52
// reaches the end of II Kings 25; at 6 II Samuel 22 follows Psalm 18 from end to end; 8 adds little
// more.
const RUN_GAP = 6;

// A run that adds only one pair to an echo, on either side, keeps it only if the pair shares this
// many words: a stock line such as "וידבר יהוה אל משה לאמר" follows many verses, as Leviticus 7:38
// steps onto 8:1. At a shared phrase of this many words or more, every single step is kept.
const SINGLE_STEP_WORDS = 8;

/**
 * The run of parallel verses that `position`'s echoes belong to: from each echo, verse after verse
 * on both sides, as long as each next verse shares a run of at least `words` words with a verse
 * just past the last one's echo. Pairs of position and its echo, the first always on the side of
 * `position`; empty for a verse without echoes.
 */
export function echoRun(file: EchoesFile, position: number, words: number): [number, number][] {
  const sharedWords = (a: number, b: number) =>
    echoesAt(file, a, words).find(([other]) => other === b)?.[1];
  // The next pair after (a, b) in direction `dir`, nearest first, with the words the two share.
  const next = (a: number, b: number, dir: 1 | -1): [number, number, number] | null => {
    for (let reach = 2; reach <= 2 * (RUN_GAP + 1); reach++) {
      for (let da = 1; da <= RUN_GAP + 1; da++) {
        const db = reach - da;
        if (db < 1 || db > RUN_GAP + 1) continue;
        const shared = sharedWords(a + dir * da, b + dir * db);
        if (shared !== undefined) return [a + dir * da, b + dir * db, shared];
      }
    }
    return null;
  };
  const run = new Map<string, [number, number]>();
  for (const [echo] of echoesAt(file, position, words)) {
    run.set(`${position} ${echo}`, [position, echo]);
    const steps: [number, number, number][] = [];
    for (const dir of [1, -1] as const) {
      let step = next(position, echo, dir);
      while (step) {
        steps.push(step);
        if (run.has(`${step[0]} ${step[1]}`)) break;
        step = next(step[0], step[1], dir);
      }
    }
    if (steps.length === 1 && steps[0][2] < SINGLE_STEP_WORDS) continue;
    for (const [a, b] of steps) run.set(`${a} ${b}`, [a, b]);
  }
  return [...run.values()];
}
