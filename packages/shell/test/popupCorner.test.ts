import { describe, expect, it } from 'vitest';
import { popupAtTop } from '../src/sidebar.ts';

describe('the corner the popup takes', () => {
  const map = { width: 1000, height: 800 };

  it('goes to the top-left only for a pointer in the bottom-left quarter', () => {
    expect(popupAtTop({ x: 100, y: 700 }, map)).toBe(true);
    expect(popupAtTop({ x: 100, y: 100 }, map)).toBe(false);
    expect(popupAtTop({ x: 900, y: 700 }, map)).toBe(false);
    expect(popupAtTop({ x: 900, y: 100 }, map)).toBe(false);
  });
});
