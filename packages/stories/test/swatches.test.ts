import { describe, it, expect } from 'vitest';
import { replaceSwatches, swatchNames } from '@torahmap/stories';

describe('swatchNames', () => {
  it('lists each square’s name, trimmed, in order', () => {
    expect(swatchNames('Short {■ short}, long {■  long }, and {■ יעקב}.')).toEqual([
      'short',
      'long',
      'יעקב',
    ]);
  });

  it('ignores braces without the square', () => {
    expect(swatchNames('A set {short} of words.')).toEqual([]);
  });
});

describe('replaceSwatches', () => {
  it('replaces only the tokens', () => {
    expect(replaceSwatches('Short {■ short}.', (name) => `[${name}]`)).toBe('Short [short].');
  });
});
