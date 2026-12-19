// The Liturgy overlay's file: the lines of the Shabbat morning service that quote the Tanakh, in
// the order they are said. Free of the page, so the script that writes the file can use it too.

import { parseVerseId, passageRef } from '@torahmap/link/tanakh';

export const LITURGY_FILE = 'overlays/liturgy/shabbat-morning.json';

export interface LiturgyLine {
  /** Its place in `parts`. */
  part: number;
  section: string;
  /** Its number within the section, as Sefaria numbers it. */
  line: number;
  /** Its first words in Hebrew, "" where the siddur text lacks the line. */
  opening: string;
  /** The verse ids it quotes, in the Tanakh's order. */
  verses: string[];
}

export interface LiturgyFile {
  /** The parts of the service, in order. */
  parts: string[];
  lines: LiturgyLine[];
}

/**
 * A line's verses in runs of consecutive verses of one chapter, so a psalm said whole is one run.
 * Its pointers start and end at its first verse.
 */
export function runsOf(verses: string[]): string[][] {
  const runs: string[][] = [];
  for (const id of verses) {
    const run = runs.at(-1);
    const [last, item] = [run && parseVerseId(run.at(-1)!), parseVerseId(id)];
    const follows = last && item && last.book === item.book && last.chapter === item.chapter;
    if (run && follows && item.verse === last.verse + 1) run.push(id);
    else runs.push([id]);
  }
  return runs;
}

/** A run as readers write it: "Psalms 145:1-21". */
export function runRef(run: string[]): string {
  const [first, last] = [parseVerseId(run[0])!, parseVerseId(run.at(-1)!)!];
  return passageRef(first.book, first, last);
}
