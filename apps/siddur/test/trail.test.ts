import { describe, expect, it } from 'vitest';
import type { SetPointer } from '@torahmap/engine';
import { trailAt } from '../src/trail.ts';

const HOPS = 20;
const atRest = (position: number) => trailAt(position, position, HOPS);

const line = (index: number, opacity: number, arrow: number, start = 0, end = 1) => ({
  index: expect.closeTo(index),
  opacity: expect.closeTo(opacity),
  start: expect.closeTo(start),
  end: expect.closeTo(end),
  arrow: expect.closeTo(arrow),
});

const byIndex = (lines: SetPointer[]) => [...lines].sort((a, b) => a.index - b.index);
const indexes = (lines: SetPointer[]) => byIndex(lines).map(({ index }) => index);

describe('trailAt', () => {
  it('shows the last five hops whole at rest, only the newest with an arrow', () => {
    expect(byIndex(atRest(10))).toEqual([
      line(5, 0.3, 0),
      line(6, 0.35, 0),
      line(7, 0.45, 0),
      line(8, 0.6, 0),
      line(9, 1, 1),
    ]);
  });

  it('grows the next hop while the oldest pulls in and the others fade', () => {
    expect(byIndex(atRest(10.5))).toEqual([
      line(5, 0.3, 0, 0.5),
      line(6, 0.325, 0),
      line(7, 0.4, 0),
      line(8, 0.525, 0),
      line(9, 0.8, 0.5),
      line(10, 1, 1, 0, 0.5),
    ]);
  });

  it('looks the same at a position reached from either side', () => {
    expect(trailAt(10.5, 10.4, HOPS)).toEqual(trailAt(10.5, 10.6, HOPS));
  });

  it('covers every hop passed in one frame, going forward', () => {
    const lines = byIndex(trailAt(14, 10, HOPS));
    expect(indexes(lines)).toEqual([6, 7, 8, 9, 10, 11, 12, 13]);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].opacity).toBeGreaterThanOrEqual(lines[i - 1].opacity);
    }
  });

  it('covers every hop passed in one frame, going back', () => {
    const lines = byIndex(trailAt(10, 14, HOPS));
    expect(indexes(lines)).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].opacity).toBeGreaterThanOrEqual(lines[i - 1].opacity);
    }
  });

  it('starts with no lines, and has one after the first hop', () => {
    expect(atRest(0)).toEqual([]);
    expect(atRest(1)).toEqual([line(0, 1, 1)]);
  });

  it('ends on the last five hops, whole', () => {
    expect(byIndex(atRest(HOPS))).toEqual([
      line(HOPS - 5, 0.3, 0),
      line(HOPS - 4, 0.35, 0),
      line(HOPS - 3, 0.45, 0),
      line(HOPS - 2, 0.6, 0),
      line(HOPS - 1, 1, 1),
    ]);
  });

  it('leaves out a hop that is on the trail by a rounding error', () => {
    expect(indexes(atRest(10 + 1e-12))).toEqual([5, 6, 7, 8, 9]);
    expect(indexes(atRest(10 - 1e-12))).toEqual([5, 6, 7, 8, 9]);
  });
});
