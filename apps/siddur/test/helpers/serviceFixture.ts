import type { Place, ServiceFile } from '@torahmap/liturgy/animated/service.ts';

export const place = (verse: string): Place => ({
  verses: [verse],
  words: [],
  marked: [],
  cutBefore: false,
  cutAfter: false,
});

/** A file with one line per list of verses, one place per verse, all in part 0. */
export const serviceOf = (...lines: string[][]): ServiceFile => ({
  parts: ['Part'],
  lines: lines.map((verses) => ({ part: 0, section: '', places: verses.map(place) })),
});
