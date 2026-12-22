export const HOP_MS = 800;
/** A seek covers its distance in about this long at top speed. */
const SEEK_MS = 1000;
/** A seek slows so that it would close the remaining distance in about this long. */
const SETTLE_MS = 80;
const HOP_RATE = 1 / HOP_MS;
/** Playing sums many small steps; a position this near a whole stop is on it. */
const ON_STOP = 1e-9;

export interface Clock {
  readonly position: number;
  /** Whether it goes on from its target. */
  readonly playing: boolean;
  /** Where it is heading, and its top speed on the way in stops per ms; `position` itself once there.
   *  A null rate goes at the pace it plays at: the hop a pause finishes. */
  readonly target: number;
  readonly rate: number | null;
}

export const clockAt = (position: number): Clock => ({
  position,
  playing: false,
  target: position,
  rate: null,
});

export const isMoving = (clock: Clock): boolean => clock.playing || clock.position !== clock.target;

/** The clock `ms` later. It moves to its target at `rate`, slowing as it nears it, so the trail
 *  shrinks back. From there, playing moves `speed` stops per HOP_MS, up to `last`. */
export function tick(clock: Clock, ms: number, last: number, speed = 1): Clock {
  if (ms <= 0) return clock;
  const pace = speed * HOP_RATE;
  const remaining = Math.abs(clock.target - clock.position);
  if (remaining > 0) {
    const rate =
      clock.rate === null ? pace : Math.min(clock.rate, Math.max(HOP_RATE, remaining / SETTLE_MS));
    if (rate * ms < remaining) {
      const step = Math.sign(clock.target - clock.position) * rate * ms;
      return { ...clock, position: clock.position + step };
    }
    return tick({ ...clock, position: clock.target }, ms - remaining / rate, last, speed);
  }
  if (!clock.playing) return clock;
  const position = clock.position + ms * pace;
  return position >= last ? clockAt(last) : { ...clock, position, target: position };
}

/** Plays on from its target, or from the start when it rests at `last`. */
export function play(clock: Clock, last: number): Clock {
  const ended = !isMoving(clock) && clock.position >= last;
  return { ...(ended ? clockAt(0) : clock), playing: true };
}

/** On to the next whole stop in the direction it was going, at the pace it plays at. */
export function pause(clock: Clock): Clock {
  const whole = Math.round(clock.position);
  const position = Math.abs(clock.position - whole) < ON_STOP ? whole : clock.position;
  const target = clock.target >= position ? Math.ceil(position) : Math.floor(position);
  return { position, playing: false, target, rate: null };
}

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
      HOP_RATE,
      Math.abs(stop - clock.position) / SEEK_MS,
      underway ? (clock.rate ?? 0) : 0,
    ),
  };
}
