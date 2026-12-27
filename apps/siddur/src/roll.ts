// When the column of words rolls on: still at each stop for a while, then on to the next.

/** What a skipped word adds to its hop at 1×, up to a number of words and past it. */
export interface SkipPace {
  ms: number;
  upTo: number;
  msPast: number;
}
export const SKIP_PACE: SkipPace = { ms: 15, upTo: 100, msPast: 5 };

/** What `words` skipped words add to their hop. */
export const skipMs = (words: number, { ms, upTo, msPast }: SkipPace = SKIP_PACE): number =>
  Math.min(words, upTo) * ms + Math.max(0, words - upTo) * msPast;

// A quote lights up this long before it arrives, and stays lit as long after it leaves.
const LIT_MS = 250;

/**
 * The roll at the clock's `position`, for hops that take `hopMs`, `ownMs` of it without the time
 * for what they skip: still for half of a hop's own time, then easing on to arrive with the line.
 * `lit` is the stop whose words are lit, if any.
 */
export function rollAt(
  position: number,
  ownMs: readonly number[],
  hopMs: readonly number[],
): { at: number; lit: number | null } {
  const hop = Math.min(hopMs.length - 1, Math.floor(position));
  if (hop < 0) return { at: 0, lit: 0 };
  const gone = (position - hop) * hopMs[hop];
  const still = ownMs[hop] / 2;
  const u = Math.max(0, (gone - still) / (hopMs[hop] - still));
  const arriving = hopMs[hop] - gone < LIT_MS;
  const leaving = gone < still + LIT_MS;
  return {
    at: hop + u * u * (3 - 2 * u),
    lit: arriving ? hop + 1 : leaving ? hop : null,
  };
}
