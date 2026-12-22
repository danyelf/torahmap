import { describe, expect, it } from 'vitest';
import { cubicsLength, type Pointer } from '@torahmap/engine';
import { LEAST_BOW } from '../src/hops.ts';
import { middleOf, smoothHops } from '../src/spline.ts';

type Point = { x: number; y: number };
const color: Pointer['color'] = [1, 1, 1];
const hop = (from: Point, to: Point): Pointer => ({ from, to, color });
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
function ends(hops: ReturnType<typeof smoothHops>) {
  return hops.map(({ from, to, cubics }) => {
    const [b, c, , e, f] = cubics;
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
      expect(smoothed.cubics[2]).toEqual(middleOf(STOPS[k], STOPS[k + 1], ZOOM));
    });
  });

  it('turns no corner and changes how sharply it turns nowhere, at a stop or a middle', () => {
    const at = ends(smooth);
    for (let k = 1; k < smooth.length; k++) {
      expect(at[k].start.way).toBeCloseTo(at[k - 1].end.way, 6);
      expect(at[k].start.turn).toBeCloseTo(at[k - 1].end.turn, 6);
    }
    for (const { cubics } of smooth) {
      const [, c, middle, e] = cubics;
      expect(angle(minus(e, middle))).toBeCloseTo(angle(minus(middle, c)), 6);
    }
  });

  it('draws every hop, even within one verse, with a length and nothing undefined', () => {
    for (const smoothed of smooth) {
      for (const { x, y } of smoothed.cubics) expect(Number.isFinite(x + y)).toBe(true);
      expect(cubicsLength(smoothed)).toBeGreaterThan(1);
    }
  });

  it('bows a short hop out further on the map when zoomed out, and a long one the same', () => {
    const middleAt = (zoom: number, k: number) => smoothHops(through(STOPS), zoom)[k].cubics[2];
    expect(middleAt(0.5, 1)).not.toEqual(middleAt(2, 1));
    expect(middleAt(0.5, 0)).toEqual(middleAt(2, 0));
  });

  it('makes one hop of one, and none of none', () => {
    const [single] = smoothHops(through(STOPS.slice(0, 2)), ZOOM);
    expect(single.cubics[2]).toEqual(middleOf(STOPS[0], STOPS[1], ZOOM));
    expect(smoothHops([], ZOOM)).toEqual([]);
  });
});

describe('the middle of a hop', () => {
  const from = { x: 0, y: 0 };
  /** How far `middle` is from the straight line between `from` and `to`, signed: left is more. */
  const strays = (to: Point, middle: Point) => {
    const d = Math.hypot(to.x, to.y);
    return d ? (middle.x * to.y - middle.y * to.x) / d : -middle.y;
  };

  it('strays to the left by the least bow on screen, whatever the zoom', () => {
    const to = { x: 1, y: 0 };
    for (const zoom of [0.2, 1, 4]) {
      expect(strays(to, middleOf(from, to, zoom)) * zoom).toBeCloseTo(LEAST_BOW);
    }
  });

  it('strays by a share of a long hop’s length, the same at every zoom, halfway along', () => {
    const to = { x: 1000, y: 0 };
    const [near, far] = [middleOf(from, to, 0.2), middleOf(from, to, 4)];
    expect(near).toEqual(far);
    expect(near.x).toBeCloseTo(500);
    expect(strays(to, near)).toBeGreaterThan(LEAST_BOW / 0.2);
  });

  it('stands above a verse a hop within it starts and ends at', () => {
    const middle = middleOf(from, from, 1);
    expect(middle.x).toBeCloseTo(0);
    expect(middle.y).toBeCloseTo(-LEAST_BOW);
  });
});
