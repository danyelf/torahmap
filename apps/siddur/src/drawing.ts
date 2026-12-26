// What the map draws of a service.

import {
  lerpColor,
  MAP_BACKGROUND,
  squareCenter,
  type ItemColor,
  type Picture,
  type Pointer,
} from '@torahmap/engine';
import type { ServiceFile, Stop } from '@torahmap/liturgy/animated/service.ts';
import type { tanakhMap } from '@torahmap/tanakh/map.ts';
import { lineColor } from './colors.ts';
import { hopPointers } from './hops.ts';
import { pictureAt, statesAt, verseColors } from './picture.ts';

/** How far a verse not heard yet is from the background to the Tanakh map's gray. */
const UNHEARD = 0.45;

/** A pointer for each hop between `stops`, and the picture at each stop, on the map's squares. */
export function drawingOf(
  file: ServiceFile,
  stops: Stop[],
  { items, baseColor }: Pick<ReturnType<typeof tanakhMap>['map'], 'items' | 'baseColor'>,
): { hops: Pointer[]; pictureOf(stop: number): Picture<ItemColor> } {
  const colorOfLine = (line: number) => lineColor(file, line);
  const colors = verseColors(stops, colorOfLine);
  const unheard = items.map((item, i) => lerpColor(MAP_BACKGROUND, baseColor(item, i), UNHEARD));
  const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));
  return {
    hops: hopPointers(stops, (verse) => centers.get(verse)!, colorOfLine),
    pictureOf: (stop) =>
      pictureAt(
        statesAt(stop, stops),
        items,
        (verse) => colors.get(verse)!,
        colorOfLine(stops[stop].line),
        (i) => unheard[i],
      ),
  };
}
