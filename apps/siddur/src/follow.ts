// The camera while it follows playback: out just far enough to keep the places ahead on screen.

import {
  boxAround,
  clampZoom,
  lerpCamera,
  STANDOUT_LARGE,
  worldToScreen,
  type Camera,
  type ItemBox,
  type Viewport,
  type WorldBox,
  type ZoomRange,
} from '@torahmap/engine';
import { LEAST_BOW, type Stop } from './hops.ts';

/** CSS pixels of the canvas the map is covered by. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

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

/** The map that `camera` shows inside the insets. */
function shownBy(camera: Camera, view: Viewport, inset: Insets): WorldBox {
  const left = camera.x - view.width / 2 / camera.zoom;
  const top = camera.y - view.height / 2 / camera.zoom;
  return {
    minX: left + inset.left / camera.zoom,
    minY: top + inset.top / camera.zoom,
    maxX: left + (view.width - inset.right) / camera.zoom,
    maxY: top + (view.height - inset.bottom) / camera.zoom,
  };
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

/** Where the camera should head so `places` (the head's line and the next stop) are on screen,
 *  widening from `from`; null when they already are. Never closer in than `from` is; `inset` is kept
 *  clear for the bar, the caption and the notch. */
export function cameraFor(
  from: Camera,
  view: Viewport,
  inset: Insets,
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
  const shown = shownBy(from, view, inset);
  if (within(grown(wanted, CLEAR_PX / from.zoom), shown, THERE_PX / from.zoom)) return null;

  const all = {
    minX: Math.min(wanted.minX, shown.minX),
    minY: Math.min(wanted.minY, shown.minY),
    maxX: Math.max(wanted.maxX, shown.maxX),
    maxY: Math.max(wanted.maxY, shown.maxY),
  };
  const width = view.width - inset.left - inset.right - 2 * CLEAR_PX;
  const height = view.height - inset.top - inset.bottom - 2 * CLEAR_PX;
  const fits = Math.min(width / (all.maxX - all.minX), height / (all.maxY - all.minY));
  const zoom = clampZoom(Math.min(from.zoom, fits), range);
  // Too wide to show it all: the places come first, and the answer no longer depends on where it starts.
  const box = zoom > fits ? wanted : all;
  const middle = {
    x: inset.left + (view.width - inset.left - inset.right) / 2,
    y: inset.top + (view.height - inset.top - inset.bottom) / 2,
  };
  return {
    x: (box.minX + box.maxX) / 2 - (middle.x - view.width / 2) / zoom,
    y: (box.minY + box.maxY) / 2 - (middle.y - view.height / 2) / zoom,
    zoom,
  };
}

/** How far a point on screen moves between `a` and `b`, at most, in CSS pixels. */
function screenMove(a: Camera, b: Camera, view: Viewport): number {
  const corners = [
    { x: a.x - view.width / 2 / a.zoom, y: a.y - view.height / 2 / a.zoom },
    { x: a.x + view.width / 2 / a.zoom, y: a.y + view.height / 2 / a.zoom },
  ];
  return Math.max(
    ...corners.flatMap((corner) => {
      const [p, q] = [worldToScreen(corner, a, view), worldToScreen(corner, b, view)];
      return [Math.abs(p.x - q.x), Math.abs(p.y - q.y)];
    }),
  );
}

/** The camera `ms` later on its way to `aim`: `lerpCamera` by `1 - exp(-ms / 200)`, and `aim` itself
 *  once within half a pixel of it. */
export function approach(camera: Camera, aim: Camera, view: Viewport, ms: number): Camera {
  const next = lerpCamera(camera, aim, 1 - Math.exp(-ms / APPROACH_MS));
  return screenMove(next, aim, view) <= THERE_PX ? aim : next;
}
