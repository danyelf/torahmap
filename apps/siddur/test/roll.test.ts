import { describe, expect, it } from 'vitest';
import { alongLegs, hopTimes, legsOf, lineAt, rollAt, passMs } from '../src/roll.ts';

describe('the time that words passed add', () => {
  it('grows with each word, up to a number of them', () => {
    expect(passMs(0)).toBe(0);
    expect(passMs(20)).toBeCloseTo(2 * passMs(10), 9);
    expect(passMs(300)).toBe(passMs(200));
  });
});

describe('the roll', () => {
  const OWN = [600, 1000, 1400];
  // The second stop's passage has a row for its end, 200 words on.
  const HALTS = [0, 1, 1, 2, 3].map((stop, row) => ({ stop, row }));
  const legs = legsOf(HALTS, [0, 0, 200, 10, 0], OWN);
  const hopMs = hopTimes(legs, OWN.length);
  const along = (position: number) => alongLegs(legs, position);
  const roll = (position: number) => rollAt(legs, along(position));
  const line = (position: number) => lineAt(legs, along(position));

  it('is at each stop’s row when the clock is, and so is the line', () => {
    [0, 1, 3, 4].forEach((halt, stop) => {
      expect(roll(stop)).toBeCloseTo(halt, 12);
      expect(line(stop)).toBeCloseTo(stop, 12);
    });
  });

  it('gives a hop the time of the passage before it', () => {
    expect(hopMs).toEqual([600, 2 * 1000 + passMs(200) + passMs(10), 1400]);
  });

  it('reaches the end of a passage, and stands there, before the line leaves', () => {
    const end = 1 + legs[1].ms / hopMs[1];
    const later = end + (0.45 * legs[2].ownMs) / hopMs[1];
    expect(roll(end)).toBeCloseTo(2, 9);
    expect(roll(later)).toBeCloseTo(2, 9);
    expect(line(end - 0.01)).toBe(1);
    expect(line(later)).toBeGreaterThan(1);
  });

  it('stands still for half of a leg’s own time, however much it passes', () => {
    expect(roll(1 + 490 / hopMs[1])).toBe(1);
    expect(roll(1 + 600 / hopMs[1])).toBeGreaterThan(1);
  });

  it('never goes back, nor does the line', () => {
    let [lastRoll, lastLine] = [0, 0];
    for (let p = 0; p <= OWN.length; p += 0.01) {
      expect(roll(p)).toBeGreaterThanOrEqual(lastRoll);
      expect(line(p)).toBeGreaterThanOrEqual(lastLine);
      [lastRoll, lastLine] = [roll(p), line(p)];
    }
  });
});
