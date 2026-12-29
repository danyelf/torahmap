/** A seek covers its distance in about this long at top speed. */
const SEEK_MS = 1000;
/** A seek slows so that it would close the remaining distance in about this long. */
const SETTLE_MS = 80;
/** The slowest a seek goes, in stops per ms. */
const LEAST_SEEK_RATE = 1 / 800;
/** A pause this near the next stop, as a share of the hop, goes on to it: a reader who pauses mostly
 *  means what was just said. */
const NEARLY = 0.2;

export interface Clock {
  readonly position: number;
  /** Whether it goes on from its target. */
  readonly playing: boolean;
  /** Where a seek is heading; `position` itself once there. */
  readonly target: number;
  /** The fastest a seek goes, in stops per ms. */
  readonly rate: number;
}

export const clockAt = (position: number): Clock => ({
  position,
  playing: false,
  target: position,
  rate: LEAST_SEEK_RATE,
});

export const isMoving = (clock: Clock): boolean => clock.playing || clock.position !== clock.target;

/** The stop the scrubber shows, which the arrow keys step from. */
export const shownStop = (clock: Clock): number => Math.floor(clock.target);

/** The clock `ms` later. A seek moves to its target at `rate`, slowing as it nears it, so the
 *  trail shrinks back. From there, playing takes `hopMs[k] / speed` over hop `k`, up to the last
 *  stop. */
export function tick(clock: Clock, ms: number, hopMs: readonly number[], speed = 1): Clock {
  if (ms <= 0) return clock;
  const remaining = Math.abs(clock.target - clock.position);
  if (remaining > 0) {
    const rate = Math.min(clock.rate, Math.max(LEAST_SEEK_RATE, remaining / SETTLE_MS));
    if (rate * ms < remaining) {
      const step = Math.sign(clock.target - clock.position) * rate * ms;
      return { ...clock, position: clock.position + step };
    }
    const arrived = { ...clock, position: clock.target };
    return tick(arrived, ms - remaining / rate, hopMs, speed);
  }
  if (!clock.playing) return clock;
  let { position } = clock;
  let left = ms;
  while (left > 0 && position < hopMs.length) {
    const hop = Math.floor(position);
    const rate = speed / hopMs[hop];
    const toStop = (hop + 1 - position) / rate;
    position = left < toStop ? position + left * rate : hop + 1;
    left -= toStop;
  }
  return position >= hopMs.length
    ? clockAt(hopMs.length)
    : { ...clock, position, target: position };
}

/** Plays on, or from the start when at `last` or on a seek to it. */
export function play(clock: Clock, last: number): Clock {
  return { ...(clock.target >= last ? clockAt(0) : clock), playing: true };
}

/** Back to the stop it left, or on to the next if nearly there. */
export const pause = (clock: Clock): Clock => seek(clock, Math.floor(clock.position + NEARLY));

/** Heads for the whole stop nearest `target`; the caller keeps it within the service. A seek already
 *  underway never slows, so a drag that calls this every frame keeps its speed. */
export function seek(clock: Clock, target: number): Clock {
  const stop = Math.round(target);
  const underway = clock.position !== clock.target;
  return {
    position: clock.position,
    playing: false,
    target: stop,
    rate: Math.max(
      LEAST_SEEK_RATE,
      Math.abs(stop - clock.position) / SEEK_MS,
      underway ? clock.rate : 0,
    ),
  };
}
