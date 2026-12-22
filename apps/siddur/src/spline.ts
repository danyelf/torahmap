// The hops as one smooth curve: no corner at a stop, and no sudden change in how sharply it turns.

import type { Cubics, Pointer } from '@torahmap/engine';

type Point = { x: number; y: number };

// How far, in CSS pixels, a hop's middle strays from the straight line at the least: a hop to a
// neighbouring verse, a pixel long on the whole map, still goes out and back, and one within a
// verse rises above it.
export const LEAST_BOW = 16;

// How far a hop's middle strays to its left, as a share of its length; LEAST_BOW on screen at the
// least, so a short hop loops out and back.
const BOW = 0.1;
// The way a hop within one verse goes, so its middle rises above the verse.
const WITHIN_VERSE = { x: 1, y: 0 };

// The knots are spaced by the square root of the distance between points (centripetal), so the
// curve keeps close to a short hop instead of swinging wide past it. A gap never closes to
// nothing, which would divide by zero.
const LEAST_KNOT = 1e-9;

/** Where the curve passes halfway from `from` to `to` at `zoom`: off to the left of the straight
 *  line by BOW of its length, or by LEAST_BOW CSS pixels when that is further. */
export function middleOf(from: Point, to: Point, zoom: number): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const d = Math.hypot(dx, dy);
  const way = d > 0 ? { x: dx / d, y: dy / d } : WITHIN_VERSE;
  const bend = Math.max(BOW * d, LEAST_BOW / zoom);
  return { x: (from.x + to.x) / 2 + way.y * bend, y: (from.y + to.y) / 2 - way.x * bend };
}

/**
 * `hops` along a natural cubic spline solved over all of them at once, through every stop and
 * through each hop's middle at `zoom`, so long hops keep a bow and short ones still loop out. The
 * middles move with the zoom, as a hop's least bow is on screen.
 */
export function smoothHops(
  hops: readonly Pointer[],
  zoom: number,
): (Pointer & { cubics: Cubics })[] {
  if (hops.length === 0) return [];
  const points = [
    ...hops.flatMap(({ from, to }) => [from, middleOf(from, to, zoom)]),
    hops.at(-1)!.to,
  ];
  const controls = naturalSpline(points);
  return hops.map((hop, k) => {
    const [[b, c], [e, f]] = [controls[2 * k], controls[2 * k + 1]];
    const cubics: Cubics = [b, c, points[2 * k + 1], e, f];
    return { ...hop, cubics };
  });
}

/** The two control points of each cubic of the natural spline through `points`, centripetal. */
function naturalSpline(points: Point[]): [Point, Point][] {
  const gaps = points
    .slice(1)
    .map((p, i) =>
      Math.max(LEAST_KNOT, Math.sqrt(Math.hypot(p.x - points[i].x, p.y - points[i].y))),
    );
  /** Each piece's two control points along one axis, from the second derivatives at its ends. */
  const controls = (v: number[]) => {
    const m = secondDerivatives(v, gaps);
    return gaps.map((h, i) => {
      const third = (v[i + 1] - v[i]) / 3;
      const [bend0, bend1] = [2 * m[i] + m[i + 1], m[i] + 2 * m[i + 1]].map(
        (b) => (h * h * b) / 18,
      );
      return [v[i] + third - bend0, v[i + 1] - third - bend1];
    });
  };
  const [xs, ys] = [controls(points.map((p) => p.x)), controls(points.map((p) => p.y))];
  return gaps.map((_, i) => [
    { x: xs[i][0], y: ys[i][0] },
    { x: xs[i][1], y: ys[i][1] },
  ]);
}

/** The spline's second derivative at each of `values`, spaced by `gaps`, none at either end: a
 *  tridiagonal system, solved by the Thomas algorithm. */
function secondDerivatives(values: number[], gaps: number[]): number[] {
  const n = values.length;
  const m = new Array<number>(n).fill(0);
  const inner = n - 2;
  if (inner < 1) return m;
  const diagonal: number[] = [];
  const right: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const [before, after] = [gaps[i - 1], gaps[i]];
    diagonal.push(2 * (before + after));
    right.push(6 * ((values[i + 1] - values[i]) / after - (values[i] - values[i - 1]) / before));
  }
  for (let i = 1; i < inner; i++) {
    const w = gaps[i] / diagonal[i - 1];
    diagonal[i] -= w * gaps[i];
    right[i] -= w * right[i - 1];
  }
  m[inner] = right[inner - 1] / diagonal[inner - 1];
  for (let i = inner - 2; i >= 0; i--) m[i + 1] = (right[i] - gaps[i + 1] * m[i + 2]) / diagonal[i];
  return m;
}
