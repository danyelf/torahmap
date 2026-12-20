import { describe, expect, it } from 'vitest';
import {
  termInk,
  TERM_HUES,
  oklabLightness,
  oklch,
  PALE_TAUPE,
  readingColors,
  WALNUT,
} from '../color.ts';

const HEX = /^#[0-9a-f]{6}$/;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('oklch', () => {
  it('fits every hue into sRGB, even at a chroma sRGB cannot reach', () => {
    for (let h = 0; h < 360; h += 15) expect(oklch(0.64, 0.4, h)).toMatch(HEX);
  });

  it('keeps the lightness it was asked for', () => {
    for (let h = 0; h < 360; h += 15) {
      expect(oklabLightness(oklch(0.64, 0.16, h))).toBeCloseTo(0.64, 2);
    }
  });
});

describe('readingColors', () => {
  const colors = readingColors(83);

  it('gives every reading its own color, all equally light', () => {
    expect(new Set(colors).size).toBe(83);
    for (const c of colors) expect(oklabLightness(c)).toBeCloseTo(0.64, 2);
  });

  it('starts from red, as the site does', () => {
    const [r, g, b] = rgb(colors[0]);
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
  });
});

describe('unread verses', () => {
  it('share one color, varying in opacity by verse, the same verse always the same', () => {
    for (const { opacity } of [WALNUT, PALE_TAUPE]) {
      expect(opacity(7)).toBe(opacity(7));
      const all = Array.from({ length: 50 }, (_, i) => opacity(i));
      expect(new Set(all).size).toBeGreaterThan(1);
      for (const o of all) {
        expect(o).toBeGreaterThan(0);
        expect(o).toBeLessThanOrEqual(1);
      }
    }
  });

  it('are dark brown on the haftarah print and pale on the search print', () => {
    expect(oklabLightness(WALNUT.fill)).toBeLessThan(oklabLightness(PALE_TAUPE.fill));
  });
});

describe('termInk', () => {
  it('gives each name a distinct dark ink', () => {
    const inks = TERM_HUES.map((_, i) => termInk(i));
    expect(new Set(inks).size).toBe(TERM_HUES.length);
    for (const ink of inks) expect(oklabLightness(ink)).toBeLessThan(0.55);
  });
});
