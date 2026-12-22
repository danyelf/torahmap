import { describe, expect, it } from 'vitest';
import type { Color } from '@torahmap/utils';
import { groupLines } from '../src/groupLines.ts';
import { pointAlong } from '../src/pointers.ts';
import type { MapItem } from '../src/types.ts';

const colors = { out: [1, 0, 0], into: [0, 1, 0], within: [0, 0, 1] } as Record<
  'out' | 'into' | 'within',
  Color
>;
const square = (id: string, x: number, y = 0): MapItem => ({ id, x, y, size: 6 });
// Group a holds a1 and a2 side by side, then a3 a row below; b1 is group b; n1 is in no group.
const items = [square('a1', 0), square('a2', 10), square('a3', 0, 6), square('b1', 40)];
const groupOf = ({ id }: MapItem) => (id.startsWith('n') ? null : id[0]);
const lines = (refs: [string, string][]) => {
  const made = groupLines([...items, square('n1', 60)], groupOf, refs, colors);
  return (group: string) => made.grownFor(group).map(({ index }) => made.pointers[index]);
};

describe('lines between groups of squares', () => {
  it('grow one line for each group a reference joins, the same curve from either', () => {
    const shown = lines([['a1', 'b1']]);
    const [out] = shown('a');
    const [into] = shown('b');
    expect([out.color, into.color]).toEqual([colors.out, colors.into]);
    expect([out.from, out.to, out.bow]).toEqual([into.from, into.to, into.bow]);
  });

  it('fade in out of a group, stop short of the box of the group they go into, and end in an arrowhead either way', () => {
    const shown = lines([['b1', 'a1']]);
    const [out] = shown('b');
    const [into] = shown('a');
    expect([out.fadesIn, out.arrowAtEnd]).toEqual([true, true]);
    expect(into.stopsShortOf).toEqual({ left: 0, top: 0, right: 14, bottom: 10 });
    expect(into.arrowAtEnd).toBe(true);
  });

  it('draw nothing for a square in no group', () => {
    const shown = lines([['n1', 'a1']]);
    expect(shown('a')).toEqual([]);
  });

  it('join two rows of one group with one arc on its left, arrowhead at the cited row', () => {
    const shown = lines([
      ['a3', 'a1'],
      ['a3', 'a2'],
      ['a1', 'a2'],
    ]);
    const arcs = shown('a');
    expect(arcs).toHaveLength(1);
    const [arc] = arcs;
    expect([arc.color, arc.arrowAtEnd, arc.from.y > arc.to.y]).toEqual([colors.within, true, true]);
    expect(arc.from.x).toBeLessThan(0);
    expect(pointAlong(arc, 0.5).x).toBeLessThan(arc.from.x);
  });
});
