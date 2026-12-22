// Where every sentence stands: each service a band below the one before, its prayers in columns of
// up to 48 rows, each prayer in rows 12 wide, so a prayer's height alone shows its length. All of
// it reads right to left, as the Hebrew does. A section's name, or in a service of one section
// each prayer's, stands in the rows above its first row, as a siddur prints it; a service's name
// stands sideways to the right of its band, as the Talmud's map names an order.

import type { MapItem } from '@torahmap/engine';
import { idHash, positionJitter } from '@torahmap/utils';
import { HEBREW_LABEL_SCALE } from '@torahmap/kit/labels/typography.ts';
import type { Prayer, Section, Service, Square, Structure } from './data.ts';

const SQUARE_SIZE = 6;
const POSITION_JITTER = 0.7;

const PRAYER_WIDTH = 12; // squares across every prayer; WIDTH in scripts/liturgy/build.py must match
const MAX_ROWS = 48; // a column holds this many rows before it breaks between paragraphs
const COLUMN_WIDTH = PRAYER_WIDTH * SQUARE_SIZE;
const COLUMN_GAP = 3 * SQUARE_SIZE;
const REFRAIN_GAP = 2; // blank squares between a stanza and its refrain or opener
const SERVICE_GAP = COLUMN_GAP + 6 * SQUARE_SIZE; // between one service's band and the next

/** A name's line height, in ems. */
export const NAME_LINE_EM = 1.2;
// Each line of a section's or prayer's name is one row tall; of a service's, two.
const NAME_SIZE = SQUARE_SIZE / NAME_LINE_EM;
const SERVICE_NAME_SIZE = 2 * NAME_SIZE;
const SERVICE_NAME_GAP = 2 * SQUARE_SIZE;
/** How far right of the map a service's name reaches. */
export const SERVICE_NAME_REACH = SERVICE_NAME_GAP + SERVICE_NAME_SIZE * NAME_LINE_EM;

// How wide a name sets, in ems a letter and for the space between its languages: fitted to how the
// days' names wrap in Chrome on a Mac. A section's name is bold, a prayer's is not. The layout keeps
// rows for as many lines as this says.
const HEBREW_EM = 0.48 * HEBREW_LABEL_SCALE;
const ENGLISH_EM = { section: 0.54, prayer: 0.51 };
const SPACE_EM = 0.5;

// The map's title stands this tall above the day, this far clear of it.
export const TITLE_HEIGHT = 8 * SQUARE_SIZE;
const TITLE_GAP = 2 * SQUARE_SIZE;
export const TITLE_TOP = -TITLE_GAP - TITLE_HEIGHT;

export interface SentenceItem extends MapItem {
  square: Square;
  service: Service;
  section: Section;
  prayer: Prayer;
}

/**
 * A name set on the map, Hebrew then English, in a box whose top left is `x`, `y`. A section's or
 * prayer's stands at the foot of its box, so one that wraps to more lines than the layout guessed
 * runs into the blank row above it, not onto its squares. A service's name is turned a quarter
 * clockwise about that corner, to read down beside its band.
 */
export interface MapName {
  he: string;
  en: string;
  kind: 'service' | 'section' | 'prayer';
  size: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Layout {
  items: SentenceItem[];
  names: MapName[];
  bounds: { width: number; height: number };
}

/**
 * The rows of a prayer's squares, breaking at a square marked `row` and at PRAYER_WIDTH. A blank gap sets
 * a refrain apart from the stanza before it, and an opener from the stanza after; a gap is a null.
 */
function rowsOf(prayer: Prayer): (Square | null)[][] {
  const rows: (Square | null)[][] = [];
  const gap = (): null[] => Array(REFRAIN_GAP).fill(null);
  for (const square of prayer.squares) {
    const last = rows[rows.length - 1];
    const before = square.refrain ? gap() : [];
    if (!last || square.row || last.length + before.length + 1 > PRAYER_WIDTH) rows.push([square]);
    else last.push(...before, square);
    const row = rows[rows.length - 1];
    if (square.opener && row.length + REFRAIN_GAP < PRAYER_WIDTH) row.push(...gap());
  }
  return rows;
}

type Named = { name: string; he: string };
type NameKind = 'section' | 'prayer';

/**
 * How many rows a name takes in its column. It sets on one line if it fits; if not, its English
 * starts a line of its own, so each language wraps only when it alone is too long for a line.
 */
export function nameRows({ name, he }: Named, kind: NameKind): number {
  const line = COLUMN_WIDTH / NAME_SIZE; // ems
  const hebrew = he.length * HEBREW_EM;
  const english = name.length * ENGLISH_EM[kind];
  const lines =
    hebrew + SPACE_EM + english <= line ? 1 : Math.ceil(hebrew / line) + Math.ceil(english / line);
  return (lines * NAME_SIZE * NAME_LINE_EM) / SQUARE_SIZE;
}

/**
 * A paragraph as the layout places it: the names above it, if it opens its prayer, then its rows.
 * A column breaks only between paragraphs.
 */
interface Block {
  prayer: Prayer;
  heads: { named: Named; kind: NameKind; rows: number }[];
  rows: (Square | null)[][];
  /** Whether a blank row sets it apart from what is above it. */
  apart: boolean;
  /** Its rows, with its names and the blank row above them. */
  height: number;
}

/** A prayer's rows, cut where a paragraph starts. */
function paragraphsOf(prayer: Prayer): (Square | null)[][][] {
  const paragraphs: (Square | null)[][][] = [];
  for (const row of rowsOf(prayer)) {
    if (!paragraphs.length || row[0]?.row) paragraphs.push([row]);
    else paragraphs[paragraphs.length - 1].push(row);
  }
  return paragraphs;
}

function blocksOf(section: Section, prayersAreSections: boolean): Block[] {
  return section.prayers.flatMap((prayer, p) => {
    const heads: Block['heads'] = [];
    if (!prayersAreSections && p === 0)
      heads.push({ named: section, kind: 'section', rows: nameRows(section, 'section') });
    if (prayer.name && !(heads.length && prayer.name === section.name)) {
      const kind = prayersAreSections ? 'section' : 'prayer';
      heads.push({ named: prayer, kind, rows: nameRows(prayer, kind) });
    }
    const headRows = heads.reduce((sum, h) => sum + h.rows, 0);
    return paragraphsOf(prayer).map((rows, i) => {
      const apart = i === 0 && (p > 0 || headRows > 0);
      return {
        prayer,
        heads: i ? [] : heads,
        rows,
        apart,
        height: (apart ? 1 : 0) + (i ? 0 : headRows) + rows.length,
      };
    });
  });
}

export function computeLayout({ services }: Structure): Layout {
  const items: SentenceItem[] = [];
  const names: MapName[] = [];
  const serviceNames: MapName[] = [];
  let bandTop = 0; // the first row of the service's band
  let width = 0;

  for (const service of services) {
    let column = 0;
    let tallest = 0; // the band's rows
    let top = 0; // the column's first row
    let row = top; // the next free row of the column
    const nextColumn = () => {
      column += 1;
      row = top = 0;
    };
    // A service of one section has the service's name for its own; its prayers are named instead.
    const prayersAreSections = service.sections.length === 1;
    for (const section of service.sections) {
      const blocks = blocksOf(section, prayersAreSections);
      const total = blocks.reduce((sum, b) => sum + b.height, 0);
      // A section that does not fit what is left of a column starts the next; one longer than a
      // column shares out its paragraphs evenly over as few columns as hold it.
      if (row > top && row + total > MAX_ROWS) nextColumn();
      const columns = row + total > MAX_ROWS ? Math.ceil(total / MAX_ROWS) : 1;
      const share = total / columns;
      let done = 0;
      let filled = 1;
      for (const block of blocks) {
        const balanced = filled < columns && done > 0 && done + block.height / 2 > filled * share;
        // Paragraphs of uneven length can leave a column too full however they are shared out.
        if (balanced || (done > 0 && row + block.height > MAX_ROWS)) {
          nextColumn();
          filled += 1;
        }
        const x = column * (COLUMN_WIDTH + COLUMN_GAP);
        // The blank row is dropped at the top of a column.
        if (block.apart && row > 0) row += 1;
        for (const { named, kind, rows } of block.heads) {
          names.push({
            he: named.he,
            en: named.name,
            kind,
            size: NAME_SIZE,
            x,
            y: (bandTop + row) * SQUARE_SIZE,
            width: COLUMN_WIDTH,
            height: rows * SQUARE_SIZE,
          });
          row += rows;
        }
        block.rows.forEach((squares, r) =>
          squares.forEach((square, n) => {
            if (square)
              items.push({
                id: square.id,
                x: x + n * SQUARE_SIZE,
                y: (bandTop + row + r) * SQUARE_SIZE,
                size: SQUARE_SIZE,
                jitter: positionJitter(idHash(square.id), POSITION_JITTER),
                square,
                service,
                section,
                prayer: block.prayer,
              });
          }),
        );
        row += block.rows.length;
        done += block.height;
        tallest = Math.max(tallest, row);
      }
    }
    width = Math.max(width, (column + 1) * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP);
    serviceNames.push({
      he: service.he,
      en: service.name,
      kind: 'service',
      size: SERVICE_NAME_SIZE,
      x: 0,
      y: bandTop * SQUARE_SIZE,
      width: tallest * SQUARE_SIZE,
      height: SERVICE_NAME_SIZE * NAME_LINE_EM,
    });
    bandTop += tallest + SERVICE_GAP / SQUARE_SIZE;
  }
  // Laid out left to right, turned around here, so each band starts at the right.
  return {
    items: items.map((item) => ({ ...item, x: width - item.x - SQUARE_SIZE })),
    names: [
      ...serviceNames.map((name) => ({ ...name, x: width + SERVICE_NAME_GAP })),
      ...names.map((name) => ({ ...name, x: width - name.x - name.width })),
    ],
    bounds: { width, height: bandTop * SQUARE_SIZE - SERVICE_GAP },
  };
}

/** The whole day with its title and service names: the box the map opens fitted to. */
export function dayBox({ bounds }: Layout) {
  return { minX: 0, minY: TITLE_TOP, maxX: bounds.width + SERVICE_NAME_REACH, maxY: bounds.height };
}
