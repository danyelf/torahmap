// Where every sentence stands: services side by side, a service's prayers in columns of up to 48
// rows, each prayer in rows 12 wide, so a prayer's height alone shows its length. All of it reads
// right to left, as the Hebrew does. A service's name, then a section's, or in a service of one
// section each prayer's, stands in the rows above its first row, as a siddur prints it.

import type { MapItem } from '@torahmap/engine';
import { idHash, positionJitter } from '@torahmap/utils';
import { HEBREW_LABEL_SCALE } from '@torahmap/kit/labels/typography.ts';
import type { Prayer, Section, Service, Square, Structure } from './data.ts';

const SQUARE_SIZE = 6;
const POSITION_JITTER = 0.7;

const PRAYER_WIDTH = 12; // squares across every prayer; WIDTH in scripts/liturgy/build.py must match
const MAX_ROWS = 48; // a column holds this many rows before it breaks between prayers
const COLUMN_WIDTH = PRAYER_WIDTH * SQUARE_SIZE;
const COLUMN_GAP = 3 * SQUARE_SIZE;
const REFRAIN_GAP = 2; // blank squares before a refrain, on its stanzas' row
const SERVICE_GAP = COLUMN_GAP + 6 * SQUARE_SIZE;

/** A name's line height, in ems. */
export const NAME_LINE_EM = 1.2;
// Each line of a section's or prayer's name is one row tall; of a service's, two.
const NAME_SIZE = SQUARE_SIZE / NAME_LINE_EM;
const SERVICE_NAME_SIZE = 2 * NAME_SIZE;

// How wide a name sets, in ems a letter: a rough mean for David Libre's Hebrew and the bold sans
// English. The layout keeps rows for as many lines as this says the name wraps to.
const HEBREW_EM = 0.5 * HEBREW_LABEL_SCALE;
const ENGLISH_EM = 0.58;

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

/** A name set on the map, Hebrew then English, in a box `width` wide whose top left is `x`, `y`. */
export interface MapName {
  he: string;
  en: string;
  size: number;
  x: number;
  y: number;
  width: number;
  service?: true;
}

export interface Layout {
  items: SentenceItem[];
  names: MapName[];
  bounds: { width: number; height: number };
}

/**
 * The rows of a prayer's squares, breaking at a square marked `row` and at 12. A refrain stands
 * after a blank gap, where it fits; a gap is a null.
 */
function rowsOf(prayer: Prayer): (Square | null)[][] {
  const rows: (Square | null)[][] = [];
  for (const square of prayer.squares) {
    const last = rows[rows.length - 1];
    const gap: null[] = square.refrain ? Array(REFRAIN_GAP).fill(null) : [];
    if (!last || square.row || last.length + gap.length + 1 > PRAYER_WIDTH) rows.push([square]);
    else last.push(...gap, square);
  }
  return rows;
}

/** How many rows a name takes, wrapped to its column, at `size`. */
export function nameRows({ name, he }: { name: string; he: string }, size = NAME_SIZE): number {
  const ems = he.length * HEBREW_EM + 1 + name.length * ENGLISH_EM;
  const lines = Math.ceil((ems * size) / COLUMN_WIDTH);
  return (lines * size * NAME_LINE_EM) / SQUARE_SIZE;
}

export function computeLayout({ services }: Structure): Layout {
  const items: SentenceItem[] = [];
  const names: MapName[] = [];
  let left = 0;
  let tallest = 0;

  for (const service of services) {
    let column = 0;
    const serviceNameRows = nameRows(service, SERVICE_NAME_SIZE);
    names.push({
      he: service.he,
      en: service.name,
      size: SERVICE_NAME_SIZE,
      x: left,
      y: 0,
      width: COLUMN_WIDTH,
      service: true,
    });
    let top = serviceNameRows; // the first row of the column below the service's name
    let row = top; // the next free row of the column
    // A service of one section has the service's name for its own; its prayers are named instead.
    const prayersNamed = service.sections.length === 1;
    for (const section of service.sections) {
      section.prayers.forEach((prayer, p) => {
        const rows = rowsOf(prayer);
        const named = prayersNamed ? prayer : p === 0 ? section : null;
        const nameHeight = named && named.name ? nameRows(named) : 0;
        // A blank row, then its name; the blank row is dropped at the top of a column.
        let above = nameHeight && 1 + nameHeight;
        if (row > top && row + above + rows.length > MAX_ROWS) {
          column += 1;
          row = top = 0;
          above = nameHeight;
        }
        const x = left + column * (COLUMN_WIDTH + COLUMN_GAP);
        row += above;
        if (nameHeight)
          names.push({
            he: named!.he,
            en: named!.name,
            size: NAME_SIZE,
            x,
            y: (row - nameHeight) * SQUARE_SIZE,
            width: COLUMN_WIDTH,
          });
        rows.forEach((squares, r) =>
          squares.forEach((square, n) => {
            if (square)
              items.push({
                id: square.id,
                x: x + n * SQUARE_SIZE,
                y: (row + r) * SQUARE_SIZE,
                size: SQUARE_SIZE,
                jitter: positionJitter(idHash(square.id), POSITION_JITTER),
                square,
                service,
                section,
                prayer,
              });
          }),
        );
        row += rows.length;
        tallest = Math.max(tallest, row);
      });
    }
    left += (column + 1) * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP + SERVICE_GAP;
  }
  // Laid out left to right above, then turned around.
  const width = left - SERVICE_GAP;
  return {
    items: items.map((item) => ({ ...item, x: width - item.x - SQUARE_SIZE })),
    names: names.map((name) => ({ ...name, x: width - name.x - name.width })),
    bounds: { width, height: tallest * SQUARE_SIZE },
  };
}

/** The whole day with its title: the box the map opens fitted to. */
export function dayBox({ bounds }: Layout) {
  return { minX: 0, minY: TITLE_TOP, maxX: bounds.width, maxY: bounds.height };
}
