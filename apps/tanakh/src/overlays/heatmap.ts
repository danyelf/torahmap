// The colors of a verse's count, from few to many, with zero apart.

import { MAP_BACKGROUND } from '@torahmap/engine';
import { type Color, type ColorStop, LOG, type Scale, scale } from '@torahmap/utils';
import { axisStrip, renderAxisWithZero } from './legend.ts';

const STOPS: ColorStop[] = [
  { t: 0, color: [0.14, 0.21, 0.33] },
  { t: 0.25, color: [0.1, 0.23, 0.38] },
  { t: 0.5, color: [0.2, 0.43, 0.33] },
  { t: 0.75, color: [0.9, 0.33, 0.13] },
  { t: 1.0, color: [1.0, 0.23, 0.18] },
];

// A verse with no count sits one shade above the background: a hint of where the verse is, not a
// count.
export const NONE = MAP_BACKGROUND.map((c) => c + 0.01) as Color;

export interface Heatmap {
  max: number;
  colorOf(count: number): Color;
  scale: Scale;
}

/** The colors of counts up to `max`. The scale starts at 1: zero is drawn apart, as `NONE`. */
export function heatmapTo(max: number): Heatmap {
  const counts = scale(1, max, LOG, STOPS);
  return { max, scale: counts, colorOf: (count) => (count === 0 ? NONE : counts.colorOf(count)) };
}

export function heatmapLegend({ max, scale }: Heatmap): string {
  const ticks: number[] = [];
  for (let value = 1; value <= max; value *= 10) ticks.push(value);
  if (ticks[ticks.length - 1] < max) ticks.push(max);
  return renderAxisWithZero(NONE, scale, ticks);
}

export const heatmapStrip = ({ scale }: Heatmap) => axisStrip(scale, ['few', 'many']);
