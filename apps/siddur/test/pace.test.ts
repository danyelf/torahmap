import { describe, expect, it } from 'vitest';
import { smoothPace } from '../src/pace.ts';

// A short hop, two long ones, one within a verse, and a short one.
const LENGTHS = [10, 300, 280, 0, 12];
const TIMES = [600, 1400, 1000, 600, 600];

/** How far along the hops the tip is at a drawn position. */
function travelled(lengths: number[], drawn: number): number {
  const hop = Math.min(lengths.length - 1, Math.floor(drawn));
  const before = lengths.slice(0, hop).reduce((sum, l) => sum + l, 0);
  return before + (drawn - hop) * lengths[hop];
}

describe('the smoothed pace', () => {
  const drawnAt = smoothPace(LENGTHS, TIMES);

  it('reaches every stop when the clock does', () => {
    for (let k = 0; k <= LENGTHS.length; k++) expect(drawnAt(k)).toBeCloseTo(k, 12);
  });

  it('keeps each hop between its stops, and never goes back', () => {
    let last = 0;
    for (let p = 0; p <= LENGTHS.length; p += 0.01) {
      const drawn = drawnAt(p);
      expect(drawn).toBeGreaterThanOrEqual(last - 1e-12);
      expect(drawn).toBeGreaterThanOrEqual(Math.floor(p) - 1e-12);
      expect(drawn).toBeLessThanOrEqual(Math.ceil(p) + 1e-12);
      last = drawn;
    }
  });

  it('changes speed nowhere suddenly, even at a stop between a short hop and a long one', () => {
    /** Per ms. */
    const speed = (p: number) =>
      (travelled(LENGTHS, drawnAt(p + 1e-7)) - travelled(LENGTHS, drawnAt(p - 1e-7))) /
      (2e-7 * TIMES[Math.floor(p)]);
    for (const k of [1, 2]) {
      const [before, after] = [speed(k - 1e-5), speed(k + 1e-5)];
      expect(Math.abs(after - before) / Math.max(before, after)).toBeLessThan(0.01);
    }
  });

  it('goes evenly between hops as long as each other', () => {
    const even = smoothPace([5, 5, 5, 5], [600, 600, 600, 600]);
    for (const p of [1.3, 1.5, 2.25]) expect(even(p)).toBeCloseTo(p, 12);
  });

  it('draws a hop of no length on time, with nothing undefined', () => {
    for (const p of [3, 3.25, 3.5, 4]) expect(Number.isFinite(drawnAt(p))).toBe(true);
    expect(smoothPace([0, 0], [600, 600])(0.5)).toBeCloseTo(0.5);
  });

  it('is the clock’s position when there are no hops', () => {
    expect(smoothPace([], [])(0)).toBe(0);
  });
});
