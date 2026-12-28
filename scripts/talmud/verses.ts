// Turns the tractates' citations round: for each verse of the Tanakh, the segments citing it.

import type { TalmudStructure, TalmudTractateText } from '@torahmap/talmud/data.ts';
import { amudName } from '@torahmap/talmud/layout.ts';
import type { CitedVerses } from '@torahmap/talmud/verses.ts';

/** The segments whose Hebrew or English cites each verse; `texts` in the structure's order. */
export function citedVerses(
  { tractates }: Pick<TalmudStructure, 'tractates'>,
  texts: readonly Pick<TalmudTractateText, 'citations' | 'englishCitations'>[],
): CitedVerses {
  const cited: CitedVerses['cited'] = {};
  tractates.forEach(({ amudim }, t) => {
    const { citations, englishCitations } = texts[t];
    amudim.forEach((amud, ai) => {
      for (let si = 0; si < amud.segmentCount; si++) {
        const here = [citations, englishCitations].flatMap((by) => by[ai]?.[si] ?? []);
        for (const verse of new Set(here.map((citation) => citation.verse))) {
          ((cited[verse] ??= {})[t] ??= []).push(`${amudName(amud)}.${si + 1}`);
        }
      }
    });
  });
  return { tractates: tractates.map(({ name }) => name), cited };
}
