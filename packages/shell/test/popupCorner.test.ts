import { describe, expect, it } from 'vitest';
import { nearBox } from '../src/sidebar.ts';

describe('whether the pointer is near the popup', () => {
  const box = { left: 100, right: 400, top: 500, bottom: 800 };

  it('is near on the box and within the margin of it', () => {
    expect(nearBox(box, { x: 200, y: 600 }, 40)).toBe(true);
    expect(nearBox(box, { x: 430, y: 600 }, 40)).toBe(true);
    expect(nearBox(box, { x: 200, y: 470 }, 40)).toBe(true);
  });

  it('is not near beyond the margin', () => {
    expect(nearBox(box, { x: 450, y: 600 }, 40)).toBe(false);
    expect(nearBox(box, { x: 200, y: 440 }, 40)).toBe(false);
  });
});
