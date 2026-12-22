// The camera while it follows playback: out just far enough to keep the places ahead on screen.

import {
  boxAround,
  cameraToFit,
  clampZoom,
  lerpCamera,
  screenToWorld,
  STANDOUT_LARGE,
  worldToScreen,
  type Camera,
  type ItemBox,
  type Viewport,
  type WorldBox,
  type ZoomRange,
} from '@torahmap/engine';
import type { Stop } from './hops.ts';
import { LEAST_BOW } from './spline.ts';

// Kept clear around a place, in CSS pixels: a hop loops this far out of its verse, which is further
// than the current verse's halo reaches.
const CLEAR_PX = LEAST_BOW;
// How far the current verse, drawn STANDOUT_LARGE times its size around its center, reaches past its
// square, as a share of its size.
const LARGE_REACH = (STANDOUT_LARGE - 1) / 2;
const APPROACH_MS = 200;
// A camera that would move nothing on screen by more than this, in CSS pixels, is there.
const THERE_PX = 0.5;

/** The verses the camera keeps on screen at `position`: where the hop under way starts, every verse
 *  of the line it reaches, and the next stop's. */
export function placesAhead(stops: readonly Stop[], position: number): string[] {
  const head = Math.ceil(position);
  const line = stops[head].line;
  const ahead = [
    stops[Math.floor(position)],
    ...stops.filter((stop) => stop.line === line),
    stops[head + 1],
  ];
  return [...new Set(ahead.flatMap((stop) => stop?.place.verses ?? []))];
}

/** The map that `camera` shows above the bottom `bottom` CSS pixels. */
function shownBy(camera: Camera, view: Viewport, bottom: number): WorldBox {
  const min = screenToWorld({ x: 0, y: 0 }, camera, view);
  const max = screenToWorld({ x: view.width, y: view.height - bottom }, camera, view);
  return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y };
}

const grown = (box: WorldBox, by: number): WorldBox => ({
  minX: box.minX - by,
  minY: box.minY - by,
  maxX: box.maxX + by,
  maxY: box.maxY + by,
});

const within = (inner: WorldBox, outer: WorldBox, slack: number): boolean =>
  inner.minX >= outer.minX - slack &&
  inner.minY >= outer.minY - slack &&
  inner.maxX <= outer.maxX + slack &&
  inner.maxY <= outer.maxY + slack;

/** Where the camera should head so `places` are on screen, widening from `from`; null when they
 *  already are. Never closer in than `from` is; the bottom `bottom` CSS pixels are kept clear for
 *  the bar. */
export function cameraFor(
  from: Camera,
  view: Viewport,
  bottom: number,
  places: readonly ItemBox[],
  range: ZoomRange,
): Camera | null {
  if (places.length === 0) return null;
  const large = places.map((p) => {
    const reach = p.size * LARGE_REACH;
    return {
      x: p.x - reach,
      y: p.y - reach,
      size: p.size + 2 * reach,
      width: (p.width ?? p.size) + 2 * reach,
    };
  });
  const wanted = boxAround(large);
  const shown = shownBy(from, view, bottom);
  if (within(grown(wanted, CLEAR_PX / from.zoom), shown, THERE_PX / from.zoom)) return null;

  const all = {
    minX: Math.min(wanted.minX, shown.minX),
    minY: Math.min(wanted.minY, shown.minY),
    maxX: Math.max(wanted.maxX, shown.maxX),
    maxY: Math.max(wanted.maxY, shown.maxY),
  };
  const width = view.width - 2 * CLEAR_PX;
  const height = view.height - bottom - 2 * CLEAR_PX;
  const fits = Math.min(width / (all.maxX - all.minX), height / (all.maxY - all.minY));
  const zoom = clampZoom(Math.min(from.zoom, fits), range);
  // Too wide to show it all: the places come first, and the answer no longer depends on where it starts.
  const box = zoom > fits ? wanted : all;
  return cameraToFit(box, view.width, view.height, range, { zoom, top: 0, bottom });
}

/** How far a point on screen moves between `a` and `b`, at most, in CSS pixels. */
function screenMove(a: Camera, b: Camera, view: Viewport): number {
  const corners = [
    screenToWorld({ x: 0, y: 0 }, a, view),
    screenToWorld({ x: view.width, y: view.height }, a, view),
  ];
  return Math.max(
    ...corners.flatMap((corner) => {
      const [p, q] = [worldToScreen(corner, a, view), worldToScreen(corner, b, view)];
      return [Math.abs(p.x - q.x), Math.abs(p.y - q.y)];
    }),
  );
}

/** The camera `ms` later on its way to `aim`, and `aim` itself once within half a pixel. */
export function approach(camera: Camera, aim: Camera, view: Viewport, ms: number): Camera {
  const next = lerpCamera(camera, aim, 1 - Math.exp(-ms / APPROACH_MS));
  return screenMove(next, aim, view) <= THERE_PX ? aim : next;
}
