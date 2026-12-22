import { describe, expect, it } from 'vitest';
import { hopPointers, stopsOf } from '../src/hops.ts';
import { lineColor } from '../src/colors.ts';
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

  it('makes one hop between each pair of stops, shown only while grown, ending in an arrow, looping out when short', () => {
    expect(hops.map((h) => [h.from, h.to])).toEqual([
      [at('A'), at('B')],
      [at('B'), at('C')],
    ]);
    for (const hop of hops) {
      expect(hop.length).toBeUndefined();
      expect(hop.arrowAtEnd).toBe(true);
      expect(hop.leastBow).toBeGreaterThan(0);
    }
  });

  it('colors a hop by the line of the stop it reaches', () => {
    expect(hops[0].color).toEqual(lineColor(file, 0));
    expect(hops[1].color).toEqual(lineColor(file, 1));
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
