// What marks a sentence said on only some of the days its map stands for: the first day of Sukkot
// may fall on Shabbat.

import type { Shape } from '@torahmap/engine';
import { hex, type Color } from '@torahmap/utils';
import type { Square } from './data.ts';
import type { DaySlug } from './days.ts';

interface Mark {
  /** The shape it keeps under an overlay; none for a plain square. */
  shape?: Shape;
  /** Its color while no overlay is on. */
  color: Color;
}

// By the words scripts/liturgy/build.py writes as a square's `when`. Any others, as "on Monday", are
// for the popup alone.
const SHABBAT = 'on Shabbat';
const NOT_SHABBAT = 'not on Shabbat';
const MARKS: Readonly<Record<string, Mark | undefined>> = {
  [SHABBAT]: { shape: 'slant', color: hex('#e0ac4a') },
  [NOT_SHABBAT]: { color: hex('#6f9fe0') },
};

const markOf = ({ when }: Square): Mark | undefined => (when ? MARKS[when] : undefined);

export const whenColor = (square: Square): Color | undefined => markOf(square)?.color;

/** A square's shape on `day`'s map: all of Shabbat's own text has the shape its text has on Yom Tov. */
export const shapeOf = (square: Square, day: DaySlug): Shape | undefined =>
  (day === 'shabbat' ? MARKS[SHABBAT] : markOf(square))?.shape;
