// The hops of a service: a pointer from each place to the next, in the order said.

import type { Pointer } from '@torahmap/engine';
import type { Color } from '@torahmap/utils';
import type { Place, ServiceFile } from './service.ts';

/** A place of the service with the line it is said in. */
export interface Stop {
  line: number;
  place: Place;
}

// How far, in CSS pixels, a hop bows out at the least: a hop to a neighbouring verse, a pixel long on
// the whole map, loops out and back, and one within a verse loops round it.
export const LEAST_BOW = 16;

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
    bow: 1,
    leastBow: LEAST_BOW,
    arrowAtEnd: true,
  }));
