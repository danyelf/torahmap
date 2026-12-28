/** A seek covers its distance in about this long at top speed. */
const SEEK_MS = 1000;
/** A seek slows so that it would close the remaining distance in about this long. */
const SETTLE_MS = 80;
/** The slowest a seek goes, in stops per ms. */
const LEAST_SEEK_RATE = 1 / 800;
/** Playing sums many small steps; a position this near a whole stop is on it. */
const ON_STOP = 1e-9;

export interface Clock {
  readonly position: number;
  /** Whether it goes on from its target. */
  readonly playing: boolean;
  /** Where it is heading; `position` itself once there. */
  readonly target: number;
  /** Whether it heads there on a seek, at up to `rate` stops per ms; else in the hop's own
   *  time, as the hop a pause finishes does. */
  readonly seeking: boolean;
  readonly rate: number;
}

export const clockAt = (position: number): Clock => ({
  position,
  playing: false,
  target: position,
  seeking: false,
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
    const rate = clock.seeking
      ? Math.min(clock.rate, Math.max(LEAST_SEEK_RATE, remaining / SETTLE_MS))
      : speed / hopMs[Math.floor(Math.min(clock.position, clock.target))];
    if (rate * ms < remaining) {
      const step = Math.sign(clock.target - clock.position) * rate * ms;
      return { ...clock, position: clock.position + step };
    }
    const arrived = { ...clock, position: clock.target, seeking: false };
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

/** Plays on, or from the start when at `last` or on a seek to it; a pause's last hop finishes. */
export function play(clock: Clock, last: number): Clock {
  const ended = clock.target >= last && (clock.seeking || clock.position >= last);
  return { ...(ended ? clockAt(0) : clock), playing: true };
}

/** On to the next whole stop in the direction it was going, in that hop's own time. */
export function pause(clock: Clock): Clock {
  const whole = Math.round(clock.position);
  const position = Math.abs(clock.position - whole) < ON_STOP ? whole : clock.position;
  const target = clock.target >= position ? Math.ceil(position) : Math.floor(position);
  return { ...clock, position, playing: false, target, seeking: false };
}

/** Heads for the whole stop nearest `target`; the caller keeps it within the service. A seek already
 *  underway never slows, so a drag that calls this every frame keeps its speed; and a clock already
 *  heading for that stop goes on as it was, a pause's hop in its own time. */
export function seek(clock: Clock, target: number): Clock {
  const stop = Math.round(target);
  const underway = clock.position !== clock.target;
  if (underway && stop === clock.target) return { ...clock, playing: false };
  return {
    position: clock.position,
    playing: false,
    target: stop,
    seeking: stop !== clock.position,
    rate: Math.max(
      LEAST_SEEK_RATE,
      Math.abs(stop - clock.position) / SEEK_MS,
      underway && clock.seeking ? clock.rate : 0,
    ),
  };
}
