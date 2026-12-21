// The hops of a service: a pointer from each place to the next, in the order said.

import type { Pointer } from '@torahmap/engine';
import type { Color } from '@torahmap/utils';
import type { Place, ServiceFile } from './service.ts';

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
 * of stop `k + 1`'s line. A hop between two places of one verse has no length.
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
    bow: 1,
    arrowAtEnd: true,
  }));
