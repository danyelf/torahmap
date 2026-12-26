// The map's colors at a stop of the service.

import type { ItemColor, Picture } from '@torahmap/engine';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';
import type { Color } from '@torahmap/utils';
import { headColor } from './colors.ts';
import type { Stop } from '@torahmap/liturgy/animated/service.ts';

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
 * The map with its verses in these states: `unheard`'s gray, the color of the first line that
 * says a verse once heard, the color of the line being said as a standout while it says it, and
 * nearly white, tinted with that color and large, at the head.
 */
export function pictureAt(
  states: Map<string, VerseState>,
  items: readonly TanakhLayout[],
  heardColor: (verse: string) => Color,
  lineColor: Color,
  unheard: (i: number) => Color,
): Picture<ItemColor> {
  const head = headColor(lineColor);
  const colors = items.map(({ id }, i) => {
    const state = states.get(id);
    if (!state) return unheard(i);
    return state === 'heard' ? heardColor(id) : state === 'head' ? head : lineColor;
  });
  const standsOut = items.map(({ id }) => {
    const state = states.get(id);
    return state === 'line' || state === 'head';
  });
  const large = items.map(({ id }) => states.get(id) === 'head');
  return { colors, standout: standsOut, halo: standsOut, large };
}

/** The last share of a hop's length, over which the colors move on to the stop it reaches. */
export const LIGHT_SHARE = 0.3;

/**
 * The two stops whose pictures the map moves between at `position`, and how far the colors have
 * gone from one to the other. When more than one stop has passed since `previous`, it is the
 * nearer stop alone, since the next frame needs neither.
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
  const fade = Math.max(0, 1 - (from + 1 - position) / LIGHT_SHARE);
  return { from, to: Math.min(from + 1, last), fade };
}
