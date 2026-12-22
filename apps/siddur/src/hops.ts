// The hops of a service: a pointer from each place to the next, in the order said.

import type { Pointer } from '@torahmap/engine';
import type { Color } from '@torahmap/utils';
import type { Place, ServiceFile } from './service.ts';

/** How long a hop takes at 1×: one shorter than `below`, in map units, takes `ms`. */
export const HOP_STEPS = [
  { name: 'near', below: 40, ms: 600 },
  { name: 'middle', below: 600, ms: 1000 },
  { name: 'far', below: Infinity, ms: 1400 },
] as const;

type Ends = Pick<Pointer, 'from' | 'to'>;

/** The straight distance between a hop's ends, in map units. */
export const hopLength = ({ from, to }: Ends): number => Math.hypot(to.x - from.x, to.y - from.y);

export const stepOf = (hop: Ends) => {
  const length = hopLength(hop);
  return HOP_STEPS.find(({ below }) => length < below)!;
};

/** A place of the service with the line it is said in. */
export interface Stop {
  line: number;
  place: Place;
}

/** Every place of the service, in order. */
export const stopsOf = (file: ServiceFile): Stop[] =>
  file.lines.flatMap((line, i) => line.places.map((place) => ({ line: i, place })));

/**
 * One pointer per hop, none shown at rest: hop `k` goes from stop `k` to stop `k + 1`, in the color
 * of stop `k + 1`'s line.
 */
export const hopPointers = (
  stops: Stop[],
  at: (verse: string) => { x: number; y: number },
  colorOf: (line: number) => Color,
): Pointer[] =>
  stops.slice(1).map(({ line, place }, k) => ({
    from: at(stops[k].place.verses[0]),
    to: at(place.verses[0]),
    color: colorOf(line),
  }));
