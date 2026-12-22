// How far along the hops the tip is drawn at each moment: every stop on the beat, the speed
// changing over about a hop instead of jumping at each stop.

/**
 * The drawn position at the clock's `position`, for hops `lengths` long that take `times`: the
 * distance travelled is a monotone cubic in time (PCHIP, Fritsch–Butland) through the distance to
 * each stop, its slope at a stop the harmonic mean of the speeds of the hops either side, nothing
 * at the ends.
 */
export function smoothPace(
  lengths: readonly number[],
  times: readonly number[],
): (position: number) => number {
  const n = lengths.length;
  if (n === 0) return (position) => position;
  const speeds = lengths.map((length, k) => length / times[k]);
  const slopes = Array.from({ length: n + 1 }, (_, k) => {
    const [before, after] = [speeds[k - 1] ?? 0, speeds[k] ?? 0];
    return before > 0 && after > 0 ? (2 * before * after) / (before + after) : 0;
  });
  return (position) => {
    const k = Math.min(n - 1, Math.max(0, Math.floor(position)));
    const u = Math.min(1, Math.max(0, position - k));
    if (lengths[k] <= 0) return k + u;
    // Hermite: from the start of hop k with slopes[k] to its end with slopes[k + 1], made per
    // unit of u by the hop's time.
    const gone =
      (u * u * u - 2 * u * u + u) * slopes[k] * times[k] +
      (3 * u * u - 2 * u * u * u) * lengths[k] +
      (u * u * u - u * u) * slopes[k + 1] * times[k];
    return k + Math.min(1, Math.max(0, gone / lengths[k]));
  };
}
