// The service's colors: one short ramp of hue and lightness for each part, so a part reads from
// here to there.

import { lerpColor } from '@torahmap/engine';
import { type Color, maxChroma, memoByValue, oklchToRgb } from '@torahmap/utils';
import type { ServiceFile } from '@torahmap/liturgy/animated/service.ts';

// OKLCH hues of the six parts, once round the wheel in the order of the service: gold, green, cyan,
// blue, magenta, coral.
const PART_HUES = [85, 145, 205, 262, 320, 25];
// Within a part, from its first line to its last, the hue moves this many degrees and the
// lightness between these two.
const HUE_SPAN = 26;
const LIGHTNESS = [0.64, 0.84];
const CHROMA_CAP = 0.17;

/** The color of part `part` at `t`, 0 for its first line and 1 for its last. */
export function partColor(part: number, t: number): Color {
  const hue = PART_HUES[part] + HUE_SPAN * (t - 0.5);
  const lightness = LIGHTNESS[0] + (LIGHTNESS[1] - LIGHTNESS[0]) * t;
  return oklchToRgb(lightness, Math.min(0.92 * maxChroma(lightness, hue), CHROMA_CAP), hue);
}

/** Each line's place within its part, 0 to 1. */
const placeInPart = memoByValue((file: ServiceFile) => {
  const firstOfPart = new Map<number, number>();
  const lastOfPart = new Map<number, number>();
  file.lines.forEach(({ part }, i) => {
    if (!firstOfPart.has(part)) firstOfPart.set(part, i);
    lastOfPart.set(part, i);
  });
  return file.lines.map(({ part }, i) => {
    const [first, last] = [firstOfPart.get(part)!, lastOfPart.get(part)!];
    return last === first ? 0.5 : (i - first) / (last - first);
  });
});

/** The color of the file's line `line`, where it falls in its part. */
export const lineColor = (file: ServiceFile, line: number): Color =>
  partColor(file.lines[line].part, placeInPart(file)[line]);

const WHITE: Color = [1, 1, 1];
// How far toward white the current verse's color goes.
const HEAD_WHITE = 0.7;

/** The color of the current verse, on a line of color `color`. */
export const headColor = (color: Color): Color => lerpColor(color, WHITE, HEAD_WHITE);
