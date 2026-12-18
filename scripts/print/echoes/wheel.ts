// The colour wheel the echoes view once laid over the map: a verse's colour is the hue in the
// direction from a centre near the end of II Kings. The map now colours echoes by distance; the
// print picture keeps the wheel.

import type { Color } from '@torahmap/utils';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';

// Where the wheel's centre lies, as a share of the map's width and height.
const CENTRE = { x: 0.503, y: 0.508 };

// The hue circle is shared out among slices of angle (degrees clockwise from straight up, as seen
// from the centre) by weight, so the slices crowded with books get more hue: the Torah's, the
// Writings' side, and the stretch before the Twelve each stay distinct. The hue falls with angle.
const SLICES: [from: number, to: number, weight: number][] = [
  [8, 74.5, 150],
  [74.5, 90, 45],
  [90, 135, 45],
  [135, 232, 20],
  [232, 260, 35],
  [260, 274, 55],
  [274, 340, 10],
  [340, 368, 0],
];
const FIRST_HUE = 185;
const BLUR_DEGREES = 2.5;
const BINS_PER_DEGREE = 10;
const BINS = 360 * BINS_PER_DEGREE;
const LIGHTNESS = 0.78;
const CHROMA = 0.17;
// Within this many map units of the centre a small step in place is a large step in angle, so the
// colour fades to grey there rather than jumping from verse to verse.
const CENTRE_FADE_RADIUS = 250;

/** The hue, in OKLCH degrees, for each tenth of a degree of angle. */
function hueTable(): number[] {
  const weight = new Float64Array(BINS);
  for (const [from, to, share] of SLICES) {
    const bins: number[] = [];
    for (let i = 0; i < BINS; i++) {
      const angle = i / BINS_PER_DEGREE;
      if ((angle >= from && angle < to) || (angle + 360 >= from && angle + 360 < to)) bins.push(i);
    }
    for (const i of bins) weight[i] += share / bins.length;
  }
  // A Gaussian blur round the circle, so the hue has no seams.
  const sigma = BLUR_DEGREES * BINS_PER_DEGREE;
  const blurred = new Float64Array(BINS);
  for (let i = 0; i < BINS; i++) {
    for (let d = -4 * sigma; d <= 4 * sigma; d++) {
      blurred[i] += weight[(i + d + BINS) % BINS] * Math.exp(-(d * d) / (2 * sigma * sigma));
    }
  }
  const total = blurred.reduce((a, b) => a + b, 0);
  let run = 0;
  return Array.from(blurred, (share) => {
    const hue = (((FIRST_HUE - (360 * run) / total) % 360) + 360) % 360;
    run += share;
    return hue;
  });
}

/** sRGB of an OKLCH colour, or null when it falls outside the screen's colours. */
function toSrgb(lightness: number, chroma: number, hue: number): Color | null {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (linear.some((c) => c < -0.0005 || c > 1.0005)) return null;
  return linear.map((c) => {
    const v = Math.min(1, Math.max(0, c));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  }) as Color;
}

/** The OKLCH colour, its chroma reduced until the screen can show it. */
function oklch(lightness: number, chroma: number, hue: number): Color {
  for (let c = chroma; c > 0; c -= 0.005) {
    const color = toSrgb(lightness, c, hue);
    if (color) return color;
  }
  return toSrgb(lightness, 0, hue)!;
}

/** Each verse's wheel colour, by id. */
export function wheelColors(items: readonly TanakhLayout[]): Map<string, Color> {
  let width = 0;
  let height = 0;
  for (const { x, y, size } of items) {
    width = Math.max(width, x + size);
    height = Math.max(height, y + size);
  }
  const centre = { x: CENTRE.x * width, y: CENTRE.y * height };
  const hues = hueTable();
  return new Map(
    items.map(({ id, x, y, size }) => {
      const dx = x + size / 2 - centre.x;
      const dy = y + size / 2 - centre.y;
      const angle = (((Math.atan2(dx, -dy) * 180) / Math.PI) % 360) + 360;
      const hue = hues[Math.min(BINS - 1, Math.round((angle % 360) * BINS_PER_DEGREE))];
      const strength = Math.min(1, Math.hypot(dx, dy) / CENTRE_FADE_RADIUS);
      return [id, oklch(LIGHTNESS, Math.round(CHROMA * strength * 1000) / 1000, hue)];
    }),
  );
}
