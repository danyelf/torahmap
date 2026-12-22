import { describe, expect, it } from 'vitest';
import { TITLE_HEIGHT } from '../src/layout.ts';
import { titleFontSize } from '../src/mapTitle.ts';

describe('titleFontSize', () => {
  it('follows the map at a readable zoom', () => {
    expect(titleFontSize(1)).toBe(TITLE_HEIGHT);
  });

  it('stops shrinking where the day button would be too small to tap', () => {
    expect(titleFontSize(0.12)).toBeGreaterThanOrEqual(16);
    expect(titleFontSize(0.01)).toBe(titleFontSize(0.12));
  });
});
