import { describe, expect, it } from 'vitest';
import { popupAtTop } from '../src/sidebar.ts';

describe('the corner the popup takes', () => {
  const map = { width: 1000, height: 1000 };

  it('goes up for a pointer in the bottom-left quarter of the map', () => {
    expect(popupAtTop({ x: 100, y: 900 }, map, false)).toBe(true);
    expect(popupAtTop({ x: 100, y: 100 }, map, false)).toBe(false);
    expect(popupAtTop({ x: 900, y: 900 }, map, false)).toBe(false);
  });

  it('does not go up for a pointer just past the middle', () => {
    expect(popupAtTop({ x: 550, y: 900 }, map, false)).toBe(false);
    expect(popupAtTop({ x: 100, y: 450 }, map, false)).toBe(false);
  });

  it('once up, stays up until the pointer is well clear of the quarter', () => {
    expect(popupAtTop({ x: 550, y: 900 }, map, true)).toBe(true);
    expect(popupAtTop({ x: 100, y: 450 }, map, true)).toBe(true);
    expect(popupAtTop({ x: 650, y: 900 }, map, true)).toBe(false);
    expect(popupAtTop({ x: 100, y: 350 }, map, true)).toBe(false);
  });
});
