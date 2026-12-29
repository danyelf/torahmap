// When the column of words rolls on: still at each halt for a while, then on to the next.

import type { Halt } from './passage.ts';

/** What a word it passes adds to its leg at 1×, and the most words that add to it. */
const PASS_MS = 15;
const MOST_PASSED = 100;

/** What passing `words` words adds to their leg. */
export const passMs = (words: number): number => Math.min(words, MOST_PASSED) * PASS_MS;

/** The way from one halt to the next. */
export interface Leg {
  /** The stop it leaves from. */
  stop: number;
  /** Whether it goes on to another stop, as the line does, or to the end of its own passage, while
   *  the line waits. */
  hops: boolean;
  /** Its time, `ownMs` of it without the time for what it passes. */
  ms: number;
  ownMs: number;
}

/** The legs between `halts`, for hops that take `hopMs` of their own; `passed` is by halt. A leg
 *  to the end of a passage takes as long as the hop after it, before what each passes. */
export const legsOf = (
  halts: readonly Halt[],
  passed: readonly number[],
  hopMs: readonly number[],
): Leg[] =>
  halts.slice(1).map(({ stop: to }, i) => {
    const { stop } = halts[i];
    const ownMs = hopMs[stop];
    return { stop, hops: to !== stop, ownMs, ms: ownMs + passMs(passed[i + 1]) };
  });

/** The time each of `hops` hops takes, with the leg through its passage before it. */
export function hopTimes(legs: readonly Leg[], hops: number): number[] {
  const times = new Array<number>(hops).fill(0);
  for (const { stop, ms } of legs) times[stop] += ms;
  return times;
}

/** The place along the legs, leg and share of it, at the clock's `position` in the stops. */
export function alongLegs(legs: readonly Leg[], position: number): number {
  const stop = Math.floor(position);
  const first = legs.findIndex((leg) => leg.stop === stop);
  if (first < 0) return legs.length;
  const own = legs.slice(first, first + (legs[first].hops ? 1 : 2));
  let gone = (position - stop) * own.reduce((sum, { ms }) => sum + ms, 0);
  if (own.length > 1 && gone >= own[0].ms) {
    gone -= own[0].ms;
    return first + 1 + gone / own[1].ms;
  }
  return first + gone / own[0].ms;
}

/** The position in the stops of the line, `along` the legs: at its stop while the words run to the
 *  end of the passage. */
export function lineAt(legs: readonly Leg[], along: number): number {
  const i = Math.floor(along);
  if (i >= legs.length) return (legs.at(-1)?.stop ?? -1) + 1;
  return legs[i].stop + (legs[i].hops ? along - i : 0);
}

/** The roll `along` the legs: still for half of a leg's own time, then easing on to arrive with the
 *  line. */
export function rollAt(legs: readonly Leg[], along: number): number {
  const i = Math.floor(along);
  if (i >= legs.length) return legs.length;
  const { ms, ownMs } = legs[i];
  const still = ownMs / 2;
  const u = Math.max(0, ((along - i) * ms - still) / (ms - still));
  return i + u * u * (3 - 2 * u);
}
