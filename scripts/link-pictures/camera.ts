// The camera of a preview card: a box of the map, centered across it.

import type { Bounds, CameraPosition } from '@torahmap/engine';

export const CARD = { width: 1200, height: 630 };
/** Screen pixels left clear around the map. */
export const MARGIN = 48;

/** Shows a whole map. */
export const wholeMap = ({ width, height }: Bounds): CameraPosition =>
  cardCamera({ minX: 0, minY: 0, maxX: width, maxY: height }, MARGIN, true);

/** Shows `box` across the card's width, its top `top` pixels down; `fitHeight` shows all of it. */
export function cardCamera(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  top: number,
  fitHeight: boolean,
): CameraPosition {
  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;
  const fits = [(CARD.width - 2 * MARGIN) / width];
  if (fitHeight) fits.push((CARD.height - top - MARGIN) / height);
  const zoom = Math.floor(Math.min(...fits) * 100) / 100;
  return { zoom, x: box.minX + width / 2, y: box.minY + (CARD.height / 2 - top) / zoom };
}
