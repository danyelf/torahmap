// Talmud-specific layout and color constants.

import { RINGS, SQUARE_GAP } from '@torahmap/engine';
import type { BookTab, SectionLabelSize, SectionName } from '@torahmap/shell/mapLabels.ts';
import type { Color } from '@torahmap/utils';

export const SEGMENT_SIZE = 6; // px per segment square

// --- Labels ---

// The perek names and the first daf numbers show from PEREK_LABEL_ZOOM; every daf from
// DAF_LABEL_ZOOM_ALL.
export const PEREK_LABEL_ZOOM = 0.7;
export const DAF_LABEL_ZOOM_ALL = 1.5;

// The Mishnah's letters show from this zoom, about where its squares become circles (zoom 2).
export const MISHNAH_LETTER_ZOOM = 2.5;

// A perek name's size at zoom 1, and the bounds it is held between, in pixels.
export const PEREK_SIZE = { base: 9, min: 7, max: 18 };

// A daf number is a fixed size, in pixels, set this far right of its column. The widest, "144b",
// is 22 wide.
export const DAF_LABEL = { fontSize: 9, offset: 4, maxWidth: 22 };

// Room for the daf numbers beside a column and below a shelf's last row, in map units, at
// PEREK_LABEL_ZOOM, where they are largest on the map.
export const DAF_LABEL_ROOM = {
  right: Math.ceil((DAF_LABEL.offset + DAF_LABEL.maxWidth) / PEREK_LABEL_ZOOM),
  below: Math.ceil(DAF_LABEL.fontSize / PEREK_LABEL_ZOOM - SEGMENT_SIZE),
};

// --- Layout constants ---

export const PEREK_GAP = 30; // vertical gap between perakim within a tractate
// A cover's room left of its tractate's squares.
export const BOOK_PADDING = 12;
// A cover's room above its tractate's name.
export const BOOK_HEADROOM = 10;
// The gap between covers on a shelf, wide enough to tell the tractates apart when their names have
// faded.
export const BOOK_GAP = 100;
export const SEDER_GAP = 120; // vertical gap between shelves (sedarim)
// A tractate's name, a tab above its first row that scales with the map. It fades out below the
// perek names' smallest size. At 17, the tightest fit, Horayot's, has 15 units to spare inside its
// tractate, and 7 at the smallest zoom it shows at. Its line box ends 20 units above the first
// row, clear of the first perek's name, which is at most 12 tall and ends 2 above that row.
export const TRACTATE_TAB: BookTab = { fontSize: 17, above: 40, inset: 6, minPx: PEREK_SIZE.min };
// The tab, and 4 units above it.
export const TRACTATE_LABEL_HEIGHT = TRACTATE_TAB.above + 4;

// Tractates taller than this row count get wrapped into multiple columns
// inside their own block. (Shabbat, Yevamot, Bava Batra, Sanhedrin, etc.)
// The threshold is in *display rows*, which roughly corresponds to half-
// dapim plus a few perek-boundary splits.
export const TRACTATE_WRAP_ROWS = 50;
// A column may start or end with part of a perek only if it holds at least this many of its rows.
// Fewer leaves a stub the heading and daf numbers outweigh.
export const MIN_PEREK_STUB_ROWS = 5;
// How much taller than the shortest possible tallest column a split may be, to cut between perakim
// rather than through one.
export const COLUMN_HEIGHT_TOLERANCE = 2 * SEGMENT_SIZE;
// Between a tractate's columns: room for the daf numbers beside a column, then 14 more.
export const TRACTATE_COLUMN_GAP = DAF_LABEL_ROOM.right + 14;

// --- The sedarim ---

/**
 * A seder: its name in Hebrew and in English, which is also its name in the data, and the tint
 * behind its tractates, red, green and blue from 0 to 1.
 */
export interface Seder extends SectionName {
  tint: readonly [number, number, number];
}

// In shelf order, top to bottom. The tints are muted but distinct enough to read against the dark
// canvas and the squares' colors; near-white ones (0.97 and up) are invisible there.
export const SEDARIM: readonly Seder[] = [
  { en: 'Zeraim', he: 'זרעים', tint: [0.45, 0.65, 0.4] }, // green
  { en: 'Moed', he: 'מועד', tint: [0.35, 0.55, 0.85] }, // blue
  { en: 'Nashim', he: 'נשים', tint: [0.85, 0.5, 0.55] }, // rose
  { en: 'Nezikin', he: 'נזיקין', tint: [0.85, 0.7, 0.3] }, // amber
  { en: 'Kodashim', he: 'קדשים', tint: [0.55, 0.4, 0.75] }, // violet
  { en: 'Tahorot', he: 'טהרות', tint: [0.4, 0.75, 0.75] }, // teal
];

// The seder labels' size. At 56 the longest, Kodashim's, runs 480 units down a
// shelf that is 620 from the next; Nezikin's, 390 of 530. The gap clears the daf
// labels beside each shelf's first tractate, which show from PEREK_LABEL_ZOOM.
export const SEDER_LABEL_SIZE: SectionLabelSize = { fontSize: 56, gapEm: 1.5 };

// --- Base colors (muted, similar, "rainfall over both") ---
// MISHNAH = violet, the one hue no search color is near. GEMARA = a warm
// parchment, so it reads as colored rather than as the gray of a square
// nothing colors.

export const MISHNAH_BASE_COLOR: readonly [number, number, number] = [0.64, 0.5, 0.84];
export const GEMARA_BASE_COLOR: readonly [number, number, number] = [0.66, 0.57, 0.42];

// A hadran line, which closes each perek, is a hollow square: a ring in this ivory round a hole of
// the map's background.
export const HADRAN_RING_COLOR: Color = [0.95, 0.93, 0.86];
// The zoom from which a square has room for the hole. Without one it would be a solid ivory block,
// the brightest thing on the map.
export const HADRAN_RING_ZOOM = RINGS.RING_MIN_SQUARE_PX / (SEGMENT_SIZE - SQUARE_GAP);

// What a segment a search does not find keeps of its base color, so Mishnah
// still shows from Gemara.
export const SEARCH_KEEPS_BASE = 0.6;

// What the Rabbis overlay leaves of a passage that names none of the picks. Less than a search
// leaves, so the picks stand out.
export const RABBIS_UNLIT_KEEPS = 0.35;

// --- Per-segment brightness jitter ---
// Each segment is a deterministic ±BRIGHTNESS_JITTER brighter or darker
// (baseColor.ts), so the grid reads as rainfall rather than flat tiles, and
// bands less against the screen's pixels (moiré).

export const BRIGHTNESS_JITTER = 0.18;

// --- Per-segment positional jitter (±px) ---
// Tiny offset on each segment so the grid doesn't read as a perfect mesh or
// band against the screen's pixels (moiré).
// Mirrors the Torah map's ±1px JITTER_RANGE; smaller because Talmud
// SEGMENT_SIZE is 6 (vs 8 on the Torah side) and over-jitter at this size
// looks like noise rather than texture.
export const POSITION_JITTER = 0.7;

// The covers are drawn over the canvas in their seder's tint at this opacity.
export const COVER_OPACITY = 0.08;
// The covers' one-pixel edge is drawn at this opacity.
export const COVER_EDGE_OPACITY = 0.3;
