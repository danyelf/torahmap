import { describe, expect, it } from 'vitest';
import { rollAt, skipMs } from '../src/roll.ts';

describe('the time a skip adds', () => {
  it('grows with each word, by less past a number of them', () => {
    const pace = { ms: 10, upTo: 50, msPast: 2 };
    expect([0, 1, 50, 51, 150].map((words) => skipMs(words, pace))).toEqual([0, 10, 500, 502, 700]);
  });
});

describe('the roll', () => {
  const OWN = [600, 1000, 1400];
  // The second hop skips two seconds' worth of words.
  const HOPS = [600, 3000, 1400];
  const at = (position: number) => rollAt(position, OWN, HOPS);

  it('is at each stop when the clock is, with its words lit', () => {
    for (let k = 0; k <= HOPS.length; k++) {
      expect(at(k).at).toBeCloseTo(k, 12);
      expect(at(k).lit).toBe(k);
    }
  });

  it('stands still for half of the hop’s own time, however much it skips', () => {
    expect(at(1 + 490 / 3000).at).toBe(1);
    expect(at(1 + 600 / 3000).at).toBeGreaterThan(1);
  });

  it('never goes back', () => {
    let last = 0;
    for (let p = 0; p <= HOPS.length; p += 0.01) {
      expect(at(p).at).toBeGreaterThanOrEqual(last);
      last = at(p).at;
    }
  });

  it('lights nothing halfway through a long skip', () => {
    expect(at(1.5).lit).toBeNull();
  });
});
