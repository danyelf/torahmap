import type { Place, ServiceFile } from '@torahmap/liturgy/animated/service.ts';

export const place = (verse: string): Place => ({
  verses: [verse],
  at: 0,
  marked: [],
});

/** A file with one line per list of verses, one place per verse, all in part 0; the
 *  lines have no words. */
export const serviceOf = (...lines: string[][]): ServiceFile => ({
  parts: ['Part'],
  text: lines.map(() => ({ section: '', words: [], ends: [] })),
  lines: lines.map((verses, text) => ({ part: 0, text, places: verses.map(place) })),
});
