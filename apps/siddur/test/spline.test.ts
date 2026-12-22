import { describe, expect, it } from 'vitest';
import { cubicsLength, pointAlong, type Pointer } from '@torahmap/engine';
import { LEAST_BOW } from '../src/hops.ts';
import { smoothHops } from '../src/spline.ts';

type Point = { x: number; y: number };
const color: Pointer['color'] = [1, 1, 1];
const hop = (from: Point, to: Point): Pointer => ({
  from,
  to,
  color,
  bow: 1,
  leastBow: LEAST_BOW,
});
/** Hops through `points` in turn. */
const through = (points: Point[]) => points.slice(1).map((to, k) => hop(points[k], to));

// A long hop, a run of neighbouring verses, a hop within one verse, and a long hop back.
const STOPS = [
  { x: 0, y: 0 },
  { x: 400, y: 120 },
  { x: 401, y: 120 },
  { x: 402, y: 120 },
  { x: 402, y: 120 },
  { x: 90, y: 300 },
];
const ZOOM = 1;

const minus = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const angle = (a: Point) => Math.atan2(a.y, a.x);

/** Which way a cubic a, b, c, d goes at its start, and how sharply it turns there, signed. */
function startOf(a: Point, b: Point, c: Point) {
  const [first, second] = [minus(b, a), minus(c, b)];
  return {
    way: angle(first),
    turn: ((2 / 3) * cross(first, second)) / Math.hypot(first.x, first.y) ** 3,
  };
}

/** Each hop's way and turn where it leaves its start and where it reaches its end. */
function ends(hops: Pointer[]) {
  return hops.map(({ from, to, cubics }) => {
    const [b, c, , e, f] = cubics!;
    const end = startOf(to, f, e);
    return { start: startOf(from, b, c), end: { way: angle(minus(to, f)), turn: -end.turn } };
  });
}

describe('hops along one smooth curve', () => {
  const smooth = smoothHops(through(STOPS), ZOOM);

  it('goes through every stop, and through the middle of each hop’s own curve', () => {
    expect(smooth.map(({ from, to }) => [from, to])).toEqual(
      through(STOPS).map(({ from, to }) => [from, to]),
    );
    smooth.forEach((smoothed, k) => {
      expect(smoothed.cubics![2]).toEqual(pointAlong(through(STOPS)[k], 0.5, ZOOM));
    });
  });

  it('turns no corner and changes how sharply it turns nowhere, at a stop or a middle', () => {
    const at = ends(smooth);
    for (let k = 1; k < smooth.length; k++) {
      expect(at[k].start.way).toBeCloseTo(at[k - 1].end.way, 6);
      expect(at[k].start.turn).toBeCloseTo(at[k - 1].end.turn, 6);
    }
    for (const { cubics } of smooth) {
      const [, c, middle, e] = cubics!;
      expect(angle(minus(e, middle))).toBeCloseTo(angle(minus(middle, c)), 6);
    }
  });

  it('draws every hop, even within one verse, with a length and nothing undefined', () => {
    for (const smoothed of smooth) {
      for (const { x, y } of smoothed.cubics!) expect(Number.isFinite(x + y)).toBe(true);
      expect(cubicsLength({ ...smoothed, cubics: smoothed.cubics! })).toBeGreaterThan(1);
    }
  });

  it('bows a short hop out further on the map when zoomed out, and a long one the same', () => {
    const middleAt = (zoom: number, k: number) => smoothHops(through(STOPS), zoom)[k].cubics![2];
    expect(middleAt(0.5, 1)).not.toEqual(middleAt(2, 1));
    expect(middleAt(0.5, 0)).toEqual(middleAt(2, 0));
  });

  it('makes one hop of one, and none of none', () => {
    const [single] = smoothHops(through(STOPS.slice(0, 2)), ZOOM);
    expect(single.cubics![2]).toEqual(pointAlong(through(STOPS)[0], 0.5, ZOOM));
    expect(smoothHops([], ZOOM)).toEqual([]);
  });
});
