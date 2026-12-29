// Where the pointers' lines are drawn on the real map, against where pointAlong says they run.

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { MAP_BACKGROUND, pointAlong, type Pointer } from '@torahmap/engine';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import type { Color } from '@torahmap/utils';
import { canvasShot } from '../browser/page.ts';

declare global {
  interface Window {
    pointerCamera?: () => { pan: number[]; zoom: number };
  }
}

export const readData = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));

/** The Tanakh's verses where the map lays them out. */
export const tanakhItems = () =>
  computeLayout(readData(STRUCTURE_FILE) as Parameters<typeof computeLayout>[0]);

/** Runs in the page: keeps the pan and zoom last given to the pointers' shader. */
export function recordPointerCamera(): void {
  const proto = WebGL2RenderingContext.prototype;
  const names = new WeakMap<WebGLUniformLocation, string>();
  const values: Record<string, number[]> = {};
  const locate = proto.getUniformLocation;
  proto.getUniformLocation = function (program, name) {
    const location = locate.call(this, program, name);
    if (location) names.set(location, name);
    return location;
  };
  for (const method of ['uniform1f', 'uniform2f'] as const) {
    const set = proto[method] as (this: unknown, ...args: unknown[]) => void;
    (proto[method] as unknown) = function (this: unknown, ...args: unknown[]) {
      const name = names.get(args[0] as WebGLUniformLocation);
      // By name, the last value set: the pointers set u_pan and u_zoom after the squares do, each
      // frame, so after a frame these are the pointers'.
      if (name) values[name] = args.slice(1) as number[];
      return set.apply(this, args);
    };
  }
  window.pointerCamera = () => ({ pan: values.u_pan, zoom: values.u_zoom[0] });
}

/** The colors of `png`'s pixels within one of each of `points`, as 0 to 1. */
function colorsNear(page: Page, png: Buffer, points: { x: number; y: number }[]) {
  return page.evaluate(
    async ({ png, points }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [img.width, img.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(img, 0, 0);
      return points.map(({ x, y }) => {
        const { data } = context.getImageData(x - 1, y - 1, 3, 3);
        return Array.from({ length: 9 }, (_, i) =>
          [...data.slice(4 * i, 4 * i + 3)].map((c) => c / 255),
        );
      });
    },
    { png: png.toString('base64'), points },
  );
}

/** Whether `pixel` is `color` laid over the map's background, at `least` of its strength or more. */
function isShadeOf(pixel: number[], color: Color, least: number): boolean {
  const over = color.map((c, i) => c - MAP_BACKGROUND[i]);
  const seen = pixel.map((c, i) => c - MAP_BACKGROUND[i]);
  const strength =
    seen.reduce((sum, c, i) => sum + c * over[i], 0) / over.reduce((sum, c) => sum + c * c, 0);
  const off = Math.hypot(...seen.map((c, i) => c - strength * over[i]));
  return strength > least && off < 0.15;
}

/** The camera the pointers were last drawn with, in CSS pixels per map unit; the page must have
 *  run recordPointerCamera before it loaded. */
export async function pointerCamera(page: Page) {
  const { pan, zoom } = await page.evaluate(() => window.pointerCamera!());
  const dpr = await page.evaluate(() => devicePixelRatio);
  return { pan, zoom: zoom / dpr, dpr };
}

/** Whether the map shows `pointer`'s color, at `least` of its strength or more, where pointAlong puts
 *  it at each of `shares`. */
export async function drawnAlong(page: Page, pointer: Pointer, shares: number[], least = 1 / 3) {
  const { pan, zoom, dpr } = await pointerCamera(page);
  const points = shares.map((t) => {
    const { x, y } = pointAlong(pointer, t);
    return { x: Math.round((x + pan[0]) * zoom * dpr), y: Math.round((y + pan[1]) * zoom * dpr) };
  });
  const near = await colorsNear(page, await canvasShot(page), points);
  return near.map((colors) => colors.some((color) => isShadeOf(color, pointer.color, least)));
}
