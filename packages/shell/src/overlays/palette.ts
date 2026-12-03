// The colors the map lights words and picks in: one set for search terms, one for picks, so the
// two never share a color or step round each other.

import { maxChroma, oklchToRgb, type Color } from '@torahmap/utils';

/**
 * Every color is this light, so none looks brighter than another on the dark map. Picks are no
 * more saturated than `CHROMA_CAP`, which holds the greens and yellows back to the strength the
 * blues and reds can reach.
 */
const LIGHTNESS = 0.74;
const CHROMA_CAP = 0.16;

/** A hair under the most the screen shows, since at the edge itself a channel rounds past 0 or 1. */
const strongest = (hue: number): Color =>
  oklchToRgb(LIGHTNESS, 0.99 * maxChroma(LIGHTNESS, hue), hue);

const capped = (hue: number): Color =>
  oklchToRgb(LIGHTNESS, Math.min(0.92 * maxChroma(LIGHTNESS, hue), CHROMA_CAP), hue);

/**
 * OKLCH hues of coral, violet, mustard, sky blue and teal. Five colors at one lightness cannot all
 * sit far enough apart to tell at a glance, so teal, 65° from mustard and from sky blue, comes last
 * and is handed out only when the other four are taken (`PREFERRED_TERM_COLORS`).
 */
export const TERM_PALETTE = [30, 315, 105, 235, 170].map(strongest);

/** How many of `TERM_PALETTE`'s colors a term's first letter chooses among. */
export const PREFERRED_TERM_COLORS = TERM_PALETTE.length - 1;

/**
 * OKLCH hues in the order picks are handed them, in the gaps between the search colors. None sits
 * between violet and coral, where colors looked closest.
 */
export const PICK_PALETTE = [275, 68, 202, 138].map(capped);

/**
 * The first place below `size` not in `taken`, looking from place `from` on and wrapping round;
 * `from` again if all are taken.
 */
export function freeColor(taken: Iterable<number>, size: number, from = 0): number {
  const used = new Set(taken);
  for (let step = 0; step < size; step++) {
    const place = (from + step) % size;
    if (!used.has(place)) return place;
  }
  return from;
}
