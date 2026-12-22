// The trail: the lines behind a position in the service, whole or growing.

import type { SetPointer } from '@torahmap/engine';

// A hop's opacity when 0 to TRAIL_HOPS hops have been made since; between those it fades evenly.
const OPACITY_BY_AGE = [1, 0.6, 0.45, 0.35, 0.3, 0.3];
/** How many hops the trail covers. */
export const TRAIL_HOPS = OPACITY_BY_AGE.length - 1;
// A shorter stretch of a hop than this is a rounding error, not a line.
const LEAST_LENGTH = 1e-6;

function opacityAt(age: number): number {
  const whole = Math.floor(age);
  const [from, to] = [OPACITY_BY_AGE[whole], OPACITY_BY_AGE[whole + 1]];
  return from + (to - from) * (age - whole);
}

/**
 * The lines at `position`, `previous` being the position a frame ago: they cover the last
 * `TRAIL_HOPS` hops and, when `previous` is more than one hop away, the hops passed since it,
 * going back all but the one nearest `previous`.
 */
export function trailAt(position: number, previous: number, hops: number): SetPointer[] {
  const more = Math.max(1, Math.abs(position - previous)) - 1;
  const back = position < previous;
  const within = (at: number) => Math.min(hops, Math.max(0, at));
  const near = within(back ? position + more : position);
  const far = within(position - TRAIL_HOPS - (back ? 0 : more));

  const lines: SetPointer[] = [];
  for (let index = Math.floor(far); index < near; index++) {
    const start = Math.max(0, far - index);
    const end = Math.min(1, near - index);
    if (end - start < LEAST_LENGTH) continue;
    const age = (Math.max(0, near - (index + 1)) * TRAIL_HOPS) / (TRAIL_HOPS + more);
    lines.push({ index, opacity: opacityAt(age), start, end, arrow: Math.max(0, 1 - age) });
  }
  return lines;
}
