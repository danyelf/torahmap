import { describe, it, expect } from 'vitest';
import { smallCapsStretches } from '../../src/popup';

const smallCapsIn = (english: string) =>
  smallCapsStretches(english).map(({ start, end }) => english.slice(start, end));

describe('smallCapsStretches', () => {
  it('sets each all-capital word in small caps after its first letter', () => {
    expect(smallCapsIn("GOD said to Moses: I am the ETERNAL, GOD's name")).toEqual([
      'OD',
      'TERNAL',
      'OD',
    ]);
  });

  it('leaves a single capital and capitalized words alone', () => {
    expect(smallCapsStretches('I said, God is Holy')).toEqual([]);
  });
});
