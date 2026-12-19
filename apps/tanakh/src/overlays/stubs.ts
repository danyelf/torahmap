// How far a pointer at rest reaches toward the verse at its other end, in map units (a cell is
// SQUARE_SIZE).
export const STUB_LENGTH = 10;

// A verse with more stubs than this draws them shorter, by the fourth root of how many more, so a
// fan of seventy does not drown the verses with one or two.
const FULL_LENGTH_STUBS = 12;

/** The share of its length each of a verse's `count` stubs is drawn at. */
export const stubShare = (count: number) => Math.min(1, (FULL_LENGTH_STUBS / count) ** 0.25);
