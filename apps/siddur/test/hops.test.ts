import { describe, expect, it } from 'vitest';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { hopPointers, stepOf } from '../src/hops.ts';
import { headColor, lineColor } from '../src/colors.ts';
import { serviceOf } from './helpers/serviceFixture.ts';

const at = (verse: string) => ({ x: verse.charCodeAt(0), y: 2 * verse.charCodeAt(0) });

describe('hops', () => {
  const file = serviceOf(['A', 'B'], ['C']);
  const stops = stopsOf(file);
  const hops = hopPointers(stops, at, (line) => lineColor(file, line));

  it('lists every place in order with its line', () => {
    expect(stops.map((s) => [s.line, s.place.verses[0]])).toEqual([
      [0, 'A'],
      [0, 'B'],
      [1, 'C'],
    ]);
  });

  it('makes one hop between each pair of stops, shown only while grown', () => {
    expect(hops.map((h) => [h.from, h.to])).toEqual([
      [at('A'), at('B')],
      [at('B'), at('C')],
    ]);
    for (const hop of hops) {
      expect(hop.length).toBeUndefined();
    }
  });

  it('colors a hop by the line of the stop it reaches', () => {
    expect(hops[0].color).toEqual(lineColor(file, 0));
    expect(hops[1].color).toEqual(lineColor(file, 1));
  });

  it('gives a hop the color of the verse being said at its tip', () => {
    expect(hops.map((hop) => hop.tipColor)).toEqual(
      [0, 1].map((k) => headColor(lineColor(file, k))),
    );
  });

  it.each([
    [0, 'near'],
    [39, 'near'],
    [40, 'middle'],
    [599, 'middle'],
    [600, 'far'],
    [3000, 'far'],
  ])('a hop %d long is %s, whichever way it goes', (length, name) => {
    const [from, to] = [
      { x: 100, y: 50 },
      { x: 100 + 0.6 * length, y: 50 - 0.8 * length },
    ];
    expect(stepOf({ from, to }).name).toBe(name);
    expect(stepOf({ from: to, to: from }).name).toBe(name);
  });

  it('takes longer the farther it goes', () => {
    const times = [10, 100, 1000].map((x) => stepOf({ from: { x: 0, y: 0 }, to: { x, y: 0 } }).ms);
    expect(times[0]).toBeLessThan(times[1]);
    expect(times[1]).toBeLessThan(times[2]);
  });

  it('keeps a hop between two places of one verse, with finite ends', () => {
    const same = serviceOf(['A', 'A', 'B']);
    const result = hopPointers(stopsOf(same), at, (line) => lineColor(same, line));
    expect(result).toHaveLength(2);
    for (const value of [...Object.values(result[0].from), ...Object.values(result[0].to)]) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });
});
