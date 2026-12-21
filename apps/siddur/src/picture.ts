// The map's colors at a stop of the service.

import type { ItemColor, Picture } from '@torahmap/engine';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';
import type { Color } from '@torahmap/utils';
import { headColor } from './colors.ts';
import type { Stop } from './hops.ts';

/** `head` is the verse the newest hop reaches, `line` any other verse of the line being said. */
export type VerseState = 'heard' | 'line' | 'head';

/** Each verse's state at a stop, by verse id; a verse not listed is unheard. */
export function statesAt(stop: number, stops: Stop[]): Map<string, VerseState> {
  const { line, place } = stops[stop];
  const states = new Map<string, VerseState>();
  for (const said of stops) {
    if (said.line > line) break;
    // The line being said comes last, so its state replaces an earlier one.
    for (const verse of said.place.verses) states.set(verse, said.line < line ? 'heard' : 'line');
  }
  states.set(place.verses[0], 'head');
  return states;
}

/** Each verse's color, by verse id: that of the first line that says it. */
export function verseColors(stops: Stop[], colorOf: (line: number) => Color): Map<string, Color> {
  const colors = new Map<string, Color>();
  for (const { line, place } of stops) {
    for (const verse of place.verses) if (!colors.has(verse)) colors.set(verse, colorOf(line));
  }
  return colors;
}

/**
 * The map with its verses in these states: `unheard`'s gray, a verse's own color once heard, that
 * color as a standout in the line being said, and nearly white, tinted with it, at the head.
 */
export function pictureAt(
  states: Map<string, VerseState>,
  items: readonly TanakhLayout[],
  colorOf: (verse: string) => Color,
  unheard: (i: number) => Color,
): Picture<ItemColor> {
  const colors = items.map(({ id }, i) => {
    const state = states.get(id);
    if (!state) return unheard(i);
    return state === 'head' ? headColor(colorOf(id)) : colorOf(id);
  });
  const standsOut = items.map(({ id }) => {
    const state = states.get(id);
    return state === 'line' || state === 'head';
  });
  return { colors, standout: standsOut, halo: standsOut };
}

/**
 * The two stops whose pictures the map moves between at `position`, and how far it has gone from
 * one to the other. When more than one stop has passed since `previous`, it is the nearer stop
 * alone, since the next frame needs neither.
 */
export function fadeAt(
  position: number,
  previous: number,
  last: number,
): { from: number; to: number; fade: number } {
  if (Math.abs(position - previous) > 1) {
    const nearest = Math.round(position);
    return { from: nearest, to: nearest, fade: 0 };
  }
  const from = Math.floor(position);
  return { from, to: Math.min(from + 1, last), fade: position - from };
}
