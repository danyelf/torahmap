import type { ScreenPoint } from './camera.ts';

/**
 * A pointer's position in the map's own coordinates, which the camera, hit
 * detection and the labels all use: measured from the canvas's top-left
 * corner rather than the window's.
 */
export function mapPoint(
  clientX: number,
  clientY: number,
  origin: { left: number; top: number },
): ScreenPoint {
  return { x: clientX - origin.left, y: clientY - origin.top };
}

/**
 * Sizes the canvas's pixels to its box on the page (the window's size where it has none), and
 * returns that box: the origin `mapPoint` measures from.
 */
export function fitCanvas(canvas: HTMLCanvasElement, dpr: number): DOMRect {
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  return canvas.getBoundingClientRect();
}
