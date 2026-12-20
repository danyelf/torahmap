// The map's title, painted on the map above the services: it grows and moves exactly as the squares do.

import { fillDayPicker } from './dayPicker.ts';
import { type DaySlug } from './days.ts';
import { TITLE_CORNER, TITLE_HEIGHT } from './layout.ts';

/** Draws `day`'s name, as the day picker, into `container`; the function returned moves it with the map. */
export function createMapTitle(
  day: DaySlug,
  squareKey: string,
  container: HTMLElement,
): (offset: { x: number; y: number }, zoom: number) => void {
  const title = document.createElement('div');
  fillDayPicker(title, day, squareKey);
  // Its line box is the title's height; the labels layer would stretch it to the layer's edges.
  title.style.cssText =
    'position:absolute;right:auto;bottom:auto;white-space:nowrap;color:#eee;font-weight:700;line-height:1;' +
    'font-family:var(--heading-font);filter:drop-shadow(0 2px 7px #000)';
  container.append(title);

  return (offset, zoom) => {
    title.style.fontSize = `${TITLE_HEIGHT * zoom}px`;
    title.style.left = `${(TITLE_CORNER.x + offset.x) * zoom}px`;
    title.style.top = `${(TITLE_CORNER.y + offset.y) * zoom}px`;
  };
}
