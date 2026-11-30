import { describe, it, expect } from 'vitest';
import {
  foldFinalLetters,
  isHebrewSeparator,
  isNikkud,
  normalizeHebrewForSearch,
} from '../src/index.ts';

describe('foldFinalLetters', () => {
  it('writes each final letter as its plain one, and leaves the rest', () => {
    expect(foldFinalLetters('ךםןףץ שלום')).toBe('כמנפצ שלומ');
    expect(foldFinalLetters('Genesis')).toBe('Genesis');
  });
});

describe('normalizeHebrewForSearch', () => {
  it('folds shin and sin written as one character to the plain letter', () => {
    expect(normalizeHebrewForSearch('שׁשׂ')).toBe('שש');
  });

  it('drops exactly what stripping the points drops, and spaces the separators', () => {
    for (let code = 0; code < 0x0600; code++) {
      const folded = normalizeHebrewForSearch(String.fromCharCode(code));
      if (isHebrewSeparator(code)) expect(folded).toBe(' ');
      else if (isNikkud(code)) expect(folded).toBe('');
      else expect(folded).not.toBe('');
    }
  });
});
