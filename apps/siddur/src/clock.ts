export const HOP_MS = 800;
/** A seek covers its distance in about this long at top speed. */
const SEEK_MS = 1000;
/** A seek slows so that it would close the remaining distance in about this long. */
const SETTLE_MS = 80;
const HOP_RATE = 1 / HOP_MS;

export interface Clock {
  readonly position: number;
  readonly playing: boolean;
  /** While not playing: where it is heading, and its top speed in stops per ms. */
  readonly target: number;
  readonly rate: number;
}

export const clockAt = (position: number): Clock => ({
  position,
  playing: false,
  target: position,
  rate: HOP_RATE,
});

export const isMoving = (clock: Clock): boolean => clock.playing || clock.position !== clock.target;

/** The clock `ms` later. Playing moves one stop per HOP_MS, up to `last`. Seeking moves at `rate`,
 *  slowing as it nears the target, so the trail shrinks back to three. */
export function tick(clock: Clock, ms: number, last: number): Clock {
  if (ms <= 0) return clock;
  if (clock.playing) {
    const position = clock.position + ms * HOP_RATE;
    return position >= last ? clockAt(last) : { ...clock, position };
  }
  const remaining = Math.abs(clock.target - clock.position);
  const speed = Math.min(clock.rate, Math.max(HOP_RATE, remaining / SETTLE_MS));
  const step = speed * ms;
  if (step >= remaining) return { ...clock, position: clock.target };
  return { ...clock, position: clock.position + Math.sign(clock.target - clock.position) * step };
}

export function play(clock: Clock, last: number): Clock {
  const position = clock.position >= last ? 0 : clock.position;
  return { position, playing: true, target: position, rate: HOP_RATE };
}

/** On to the next whole stop in the direction it was going, at the pace of one stop per HOP_MS. */
export function pause(clock: Clock): Clock {
  const forward = clock.playing || clock.target >= clock.position;
  const target = forward ? Math.ceil(clock.position) : Math.floor(clock.position);
  return { position: clock.position, playing: false, target, rate: HOP_RATE };
}

/** Heads for the whole stop nearest `target`; the caller keeps it within the service. */
export function seek(clock: Clock, target: number): Clock {
  const stop = Math.round(target);
  return {
    position: clock.position,
    playing: false,
    target: stop,
    rate: Math.max(HOP_RATE, Math.abs(stop - clock.position) / SEEK_MS),
  };
}
