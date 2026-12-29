import { describe, expect, it } from 'vitest';
import type { Color } from '@torahmap/utils';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { fadeAt, pictureAt, statesAt, verseColors } from '../src/picture.ts';
import type { ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { place, serviceOf } from './helpers/serviceFixture.ts';

const statesIn = (file: ServiceFile, stop: number) =>
  Object.fromEntries(statesAt(stop, stopsOf(file)));

describe('statesAt', () => {
  const file = serviceOf(['A', 'B'], ['C', 'D', 'E'], ['F']);

  it('tells the head, the rest of its line, and what was heard before it', () => {
    expect(statesIn(file, 3)).toEqual({ A: 'heard', B: 'heard', C: 'line', D: 'head', E: 'line' });
  });

  it('un-hears going back', () => {
    expect(statesIn(file, 0)).toEqual({ A: 'head', B: 'line' });
  });

  it('makes only the first verse of a place the head', () => {
    const run = { ...place('A'), verses: ['A', 'B', 'C'] };
    const service = serviceOf(['A']);
    const oneRun = { ...service, lines: [{ ...service.lines[0], places: [run] }] };
    expect(statesIn(oneRun, 0)).toEqual({ A: 'head', B: 'line', C: 'line' });
  });

  it('keeps a line of one place to its head', () => {
    expect(statesIn(file, 5)).toMatchObject({ E: 'heard', F: 'head' });
  });

  it('lights all of a line of 19 places, from its first to its last', () => {
    const verses = Array.from({ length: 19 }, (_, i) => `V${i}`);
    const long = serviceOf(['A'], verses, ['Z']);
    for (const at of [0, 9, 18]) {
      const states = statesIn(long, 1 + at);
      expect(states.A).toBe('heard');
      expect(states.Z).toBeUndefined();
      verses.forEach((verse, i) => expect(states[verse]).toBe(i === at ? 'head' : 'line'));
    }
  });

  it('keeps a verse the head through two stops on it', () => {
    const twice = serviceOf(['A', 'B'], ['B', 'C']);
    expect(statesIn(twice, 1)).toEqual({ A: 'line', B: 'head' });
    expect(statesIn(twice, 2)).toEqual({ A: 'heard', B: 'head', C: 'line' });
  });

  it('shows a verse heard before as in the line when the line says it again', () => {
    expect(statesIn(serviceOf(['A'], ['B', 'A']), 1)).toEqual({ A: 'line', B: 'head' });
  });
});

const RED: Color = [1, 0, 0];
const BLUE: Color = [0, 0, 1];
const GRAY: Color = [0.2, 0.2, 0.2];

describe('verseColors', () => {
  it('gives a verse the color of the first line that says it', () => {
    const colors = verseColors(stopsOf(serviceOf(['A', 'B'], ['B', 'C'])), (line) =>
      line === 0 ? RED : BLUE,
    );
    expect(Object.fromEntries(colors)).toEqual({ A: RED, B: RED, C: BLUE });
  });
});

describe('pictureAt', () => {
  const items = ['unheard', 'heard', 'line', 'head'].map((id, i): TanakhLayout => {
    return { id, book: 'Psalms', chapter: 1, verse: i + 1, x: i, y: 0, size: 6 };
  });
  // Every verse was heard first in red; the line being said is blue.
  const picture = pictureAt(
    new Map([
      ['heard', 'heard'],
      ['line', 'line'],
      ['head', 'head'],
    ]),
    items,
    () => RED,
    BLUE,
    () => GRAY,
  );

  it('colors a verse heard before in its first color, and the line being said in its own', () => {
    expect(picture.colors.slice(0, 3)).toEqual([GRAY, RED, BLUE]);
  });

  it('makes the head whiter, with the tint of the line being said', () => {
    const [r, g, b] = picture.colors[3] as Color;
    expect(b).toBe(1);
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(1);
    expect(g).toBe(r);
  });

  it('makes the line being said stand out with a halo, and nothing else', () => {
    expect(picture.standout).toEqual([false, false, true, true]);
    expect(picture.halo).toEqual([false, false, true, true]);
  });

  it('draws the head large', () => {
    expect(picture.large).toEqual([false, false, false, true]);
  });
});

describe('fadeAt', () => {
  it('holds the stop behind until the line nears the stop ahead, whichever way it is going', () => {
    expect(fadeAt(4.65, 4.6, 9)).toEqual({ from: 4, to: 5, fade: 0 });
    expect(fadeAt(4.65, 4.7, 9)).toEqual({ from: 4, to: 5, fade: 0 });
  });

  it('lights the stop ahead over the last stretch, whichever way it is going', () => {
    for (const previous of [4.8, 4.9]) {
      const { from, to, fade } = fadeAt(4.85, previous, 9);
      expect([from, to]).toEqual([4, 5]);
      expect(fade).toBeCloseTo(0.5);
    }
    expect(fadeAt(4.9999, 4.9, 9).fade).toBeCloseTo(1, 2);
  });

  it('moves on to the pair behind when it goes back across a stop', () => {
    expect(fadeAt(5, 5.02, 9)).toEqual({ from: 5, to: 6, fade: 0 });
    const { from, to, fade } = fadeAt(4.98, 5, 9);
    expect([from, to]).toEqual([4, 5]);
    expect(fade).toBeCloseTo(0.93, 2);
  });

  it('has no stop after the last', () => {
    expect(fadeAt(9, 8.9, 9)).toEqual({ from: 9, to: 9, fade: 0 });
  });

  it('shows the nearer stop alone when several pass in a frame', () => {
    expect(fadeAt(6.75, 3, 9)).toEqual({ from: 7, to: 7, fade: 0 });
    expect(fadeAt(6.25, 9, 9)).toEqual({ from: 6, to: 6, fade: 0 });
  });
});
