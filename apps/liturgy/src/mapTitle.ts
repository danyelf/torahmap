// The map's title, painted on the map above the services: it grows and moves exactly as the squares do.

import { fillDayPicker } from './dayPicker.ts';
import { type DaySlug } from './days.ts';
import { TITLE_HEIGHT, TITLE_TOP } from './layout.ts';

// Smaller than this the day button is too small to read or tap, as on a phone fitted to Yom Kippur.
const MIN_TITLE_PX = 16;

/** The title's font size in screen pixels: its height on the map, but never below the minimum. */
export function titleFontSize(zoom: number): number {
  return Math.max(MIN_TITLE_PX, TITLE_HEIGHT * zoom);
}

/**
 * Draws `day`'s name, as the day picker, into `container`, its right edge at `right` on the map;
 * the function returned moves it with the map.
 */
export function createMapTitle(
  day: DaySlug,
  squareKey: string,
  right: number,
  container: HTMLElement,
): (offset: { x: number; y: number }, zoom: number) => void {
  const title = document.createElement('div');
  fillDayPicker(title, day, squareKey);
  // The z-index keeps the open list over the prayers' names, which come later in the layer.
  // The title's line box is its height; the labels layer would stretch it to the layer's edges.
  title.style.cssText =
    'position:absolute;z-index:1;right:auto;bottom:auto;white-space:nowrap;color:#eee;font-weight:700;line-height:1;' +
    'font-family:var(--heading-font);filter:drop-shadow(0 2px 7px #000);transform:translateX(-100%)';
  container.append(title);

  return (offset, zoom) => {
    const fontSize = titleFontSize(zoom);
    title.style.fontSize = `${fontSize}px`;
    title.style.left = `${(right + offset.x) * zoom}px`;
    // Its bottom edge stays on the map, so a title held at its minimum size grows upward.
    const bottom = (TITLE_TOP + offset.y + TITLE_HEIGHT) * zoom;
    title.style.top = `${bottom - fontSize}px`;
    title.style.setProperty('--title-bottom', `${bottom}px`);
  };
}
