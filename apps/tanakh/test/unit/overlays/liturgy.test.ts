import { describe, it, expect } from 'vitest';
import { liturgyOverlay } from '../../../src/overlays/liturgy';
import type { LiturgyFile } from '../../../src/overlays/liturgy/data';
import { createVerses } from '../../helpers/fixtures';
import { squareCenter } from '@torahmap/engine';

const items = createVerses(10);
const id = (n: number) => items[n - 1].id;

// Three lines: verse 1; then verse 3 and verses 5 to 7, a whole psalm; then verse 9.
const liturgy: LiturgyFile = {
  parts: ['One'],
  lines: [
    { part: 0, section: 'A', line: 1, verses: [id(1)] },
    { part: 0, section: 'B', line: 1, verses: [id(3), id(5), id(6), id(7)] },
    { part: 0, section: 'C', line: 1, verses: [id(9)] },
  ],
};
const data = { liturgy, texts: null };
const settings = { shade: 'both' as const };
const pointers = liturgyOverlay.pointersFor!({ items, settings, data });
const at = (n: number) => squareCenter(items[n - 1]);
const hop = (from: number, to: number) => [at(from), at(to)];

function grownFor(n: number) {
  const grown = liturgyOverlay.grownPointersFor!({
    items,
    settings,
    data,
    focus: { hovered: items[n - 1], pinned: null },
  });
  return grown.map(({ index }) => pointers[index]);
}

const hops = (list: typeof pointers) => list.map(({ from, to }) => [from, to]);

describe('Liturgy overlay pointers', () => {
  it('rests on one pointer from each line to the next, from and to the first verse of a run', () => {
    expect(hops(pointers.filter((p) => p.length))).toEqual([hop(1, 3), hop(5, 9)]);
  });

  it("grows, for any verse of a run, the pointers in from the line before and on to the next, at the run's first verse", () => {
    for (const n of [5, 6, 7]) {
      const grown = hops(grownFor(n));
      expect(grown).toHaveLength(2);
      expect(grown).toContainEqual(hop(1, 5));
      expect(grown).toContainEqual(hop(5, 9));
    }
  });

  it('grows pointers all the way', () => {
    for (const n of [1, 3, 5, 9]) {
      expect(grownFor(n).length).toBeGreaterThan(0);
      for (const p of grownFor(n)) expect(p.reach).toBe(1);
    }
  });

  it('grows nothing for a verse the service does not quote', () => {
    expect(grownFor(2)).toEqual([]);
  });
});

describe('Liturgy overlay panel', () => {
  const rowsFor = (n: number | null) => {
    const panel = document.createElement('div');
    const traveled: string[] = [];
    const verse = n === null ? null : items[n - 1];
    liturgyOverlay.renderFocus!(panel, verse, null, settings, data, (to) => traveled.push(to));
    const buttons = [...panel.querySelectorAll('button')];
    buttons.forEach((b) => b.click());
    return traveled;
  };

  it('lists, for a verse of a run, the line before, its run and the line after, each traveling to where its pointer ends', () => {
    expect(rowsFor(6)).toEqual([id(1), id(5), id(9)]);
    expect(rowsFor(3)).toEqual([id(1), id(3), id(9)]);
  });

  it('has no line before the first or after the last', () => {
    expect(rowsFor(1)).toEqual([id(1), id(3)]);
    expect(rowsFor(9)).toEqual([id(5), id(9)]);
  });

  it('is empty for a verse the service does not quote', () => {
    expect(rowsFor(2)).toEqual([]);
  });
});
