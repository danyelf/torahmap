import { describe, it, expect } from 'vitest';
import { liturgyOverlay } from '../../../src/overlays/liturgy';
import type { LiturgyFile } from '../../../src/overlays/liturgy/data';
import { createVerses } from '../../helpers/fixtures';
import { squareCenter } from '@torahmap/engine';
import type { TanakhLayout } from '../../../src/types';

const items = createVerses(10);
const id = (n: number) => items[n - 1].id;

// Three lines: verse 1, then verses 4 to 6 (a whole psalm), then verse 9.
const liturgy: LiturgyFile = {
  parts: ['One'],
  lines: [
    { part: 0, section: 'A', line: 1, verses: [id(1)] },
    { part: 0, section: 'B', line: 1, verses: [id(4), id(5), id(6)] },
    { part: 0, section: 'C', line: 1, verses: [id(9)] },
  ],
};
const data = { liturgy };
const settings = { shade: 'both' as const };
const pointers = liturgyOverlay.pointersFor!({ items, settings, data });
const at = (n: number) => squareCenter(items[n - 1]);

function grownFor(verse: TanakhLayout) {
  const grown = liturgyOverlay.grownPointersFor!({
    items,
    settings,
    data,
    focus: { hovered: verse, pinned: null },
  });
  return grown.map(({ index }) => pointers[index]);
}

describe('Liturgy overlay pointers', () => {
  it('rests on one pointer from each line to the next', () => {
    expect(pointers.filter((p) => p.length).map(({ from, to }) => [from, to])).toEqual([
      [at(1), at(4)],
      [at(6), at(9)],
    ]);
  });

  it('grows, for a verse inside a line, the pointers in from the line before and on to the next', () => {
    expect(grownFor(items[4]).map(({ from, to }) => [from, to])).toEqual([
      [at(1), at(5)],
      [at(5), at(9)],
    ]);
  });

  it('grows pointers all the way, and only from or to the focused verse', () => {
    for (const n of [1, 4, 5, 6, 9]) {
      const grown = grownFor(items[n - 1]);
      expect(grown.length).toBeGreaterThan(0);
      for (const p of grown) {
        expect(p.reach).toBe(1);
        expect([p.from, p.to]).toContainEqual(at(n));
      }
    }
  });

  it('grows nothing for a verse the service does not quote', () => {
    expect(grownFor(items[1])).toEqual([]);
  });
});
