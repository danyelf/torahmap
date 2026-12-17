import { describe, expect, it } from 'vitest';
import { joinAdjacent } from '../src/textRange';

describe('joining stretches of a text', () => {
  const text = 'GOD spoke to Moses, saying: go';
  const word = (w: string, kind = 'a') => ({
    start: text.indexOf(w),
    end: text.indexOf(w) + w.length,
    kind,
  });
  const read = (ranges: { start: number; end: number }[]) =>
    ranges.map(({ start, end }) => text.slice(start, end));

  it('joins words with only spaces and punctuation between, and not across a word', () => {
    expect(
      read(joinAdjacent(text, [word('GOD'), word('to'), word('Moses'), word('saying')])),
    ).toEqual(['GOD', 'to Moses, saying']);
  });

  it('keeps apart neighbors that do not belong together', () => {
    const ranges = [word('to', 'a'), word('Moses', 'b')];
    expect(read(joinAdjacent(text, ranges, (a, b) => a.kind === b.kind))).toEqual(['to', 'Moses']);
  });
});
