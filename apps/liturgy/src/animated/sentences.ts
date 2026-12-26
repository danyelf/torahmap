import { verseIdOfRef } from '@torahmap/link/tanakh';
import type { Structure } from '../data.ts';

/** The first square of `services` that quotes each verse, by the verse's id. */
export function firstSentences(
  { services }: Structure,
  played: readonly string[],
): ReadonlyMap<string, string> {
  const first = new Map<string, string>();
  const squares = services
    .filter(({ slug }) => played.includes(slug))
    .flatMap(({ sections }) => sections)
    .flatMap(({ prayers }) => prayers)
    .flatMap((prayer) => prayer.squares);
  for (const { id, sources = [] } of squares) {
    for (const { ref } of sources) {
      const verse = verseIdOfRef(ref);
      if (!first.has(verse)) first.set(verse, id);
    }
  }
  return first;
}
