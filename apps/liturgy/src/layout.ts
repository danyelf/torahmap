// Where every sentence stands: services side by side, a service's prayers in columns of up to 48
// rows, each prayer in rows 12 wide, so a prayer's height alone shows its length. All of it reads
// right to left, as the Hebrew does.

import type { MapItem } from '@torahmap/engine';
import { idHash, positionJitter } from '@torahmap/utils';
import { sectionLabelReach, type BookBox, type BookTab } from '@torahmap/kit/labels/mapLabels.ts';
import type { Prayer, Section, Service, Square, Structure } from './data.ts';

const SQUARE_SIZE = 6;
const POSITION_JITTER = 0.7;

const PRAYER_WIDTH = 12; // squares across every prayer; WIDTH in scripts/liturgy/build.py must match
const MAX_ROWS = 48; // a column holds this many rows before it breaks between prayers
const COLUMN_WIDTH = PRAYER_WIDTH * SQUARE_SIZE;
const TAB_ROOM = 5 * SQUARE_SIZE; // beside each column, for a section's name
const COLUMN_GAP = TAB_ROOM + 2 * SQUARE_SIZE;
const SERVICE_GAP = COLUMN_GAP + 6 * SQUARE_SIZE;

/** A service's name, above its first column. */
export const SERVICE_LABEL_SIZE = { fontSize: 14, gapEm: 0.5 };
/** A section's or prayer's name, in the room left of its column, level with its first row. */
export const TAB: BookTab = {
  fontSize: 5, // its line, 1.2em, is one row tall
  above: 0,
  inset: COLUMN_WIDTH + SQUARE_SIZE / 2,
  minPx: 3.5,
};

// The map's title stands this tall above the services' names, this far clear of them.
export const TITLE_HEIGHT = 8 * SQUARE_SIZE;
const TITLE_GAP = 2 * SQUARE_SIZE;
export const TITLE_TOP = -sectionLabelReach(SERVICE_LABEL_SIZE) - TITLE_GAP - TITLE_HEIGHT;

export interface SentenceItem extends MapItem {
  square: Square;
  service: Service;
  section: Section;
  prayer: Prayer;
}

export interface Layout {
  items: SentenceItem[];
  books: BookBox[];
  bounds: { width: number; height: number };
}

/** The rows of a prayer's squares: each a list, breaking at a square marked `row` and at 12. */
function rowsOf(prayer: Prayer): Square[][] {
  const rows: Square[][] = [];
  for (const square of prayer.squares) {
    const last = rows[rows.length - 1];
    if (!last || last.length === PRAYER_WIDTH || square.row) rows.push([square]);
    else last.push(square);
  }
  return rows;
}

export function computeLayout({ services }: Structure): Layout {
  const items: SentenceItem[] = [];
  const books: BookBox[] = [];
  let left = 0;
  let tallest = 0;

  for (const service of services) {
    let column = 0;
    let row = 0; // the next free row of the column
    // A service of one section has the service's name for its own; its prayers are named instead.
    const tabsArePrayers = service.sections.length === 1;
    service.sections.forEach((section, s) => {
      section.prayers.forEach((prayer, p) => {
        const rows = rowsOf(prayer);
        // A blank row before a section, dropped when its first prayer starts a column.
        const gap = p === 0 && s > 0 ? 1 : 0;
        if (row + gap > 0 && row + gap + rows.length > MAX_ROWS) {
          column += 1;
          row = 0;
        } else row += gap;
        const x = left + column * (COLUMN_WIDTH + COLUMN_GAP);
        if (tabsArePrayers || p === 0)
          books.push({
            name: tabsArePrayers ? prayer.name : section.name,
            hebrewName: '',
            section: service.name,
            minX: x,
            maxX: x + COLUMN_WIDTH,
            minY: row * SQUARE_SIZE,
          });
        rows.forEach((squares, r) =>
          squares.forEach((square, n) =>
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
            }),
          ),
        );
        row += rows.length;
        tallest = Math.max(tallest, row);
      });
    });
    left += (column + 1) * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP + SERVICE_GAP;
  }
  // Laid out left to right above, then turned around.
  const width = left - SERVICE_GAP;
  return {
    items: items.map((item) => ({ ...item, x: width - item.x - SQUARE_SIZE })),
    books: books.map((book) => ({ ...book, minX: width - book.maxX, maxX: width - book.minX })),
    bounds: { width, height: tallest * SQUARE_SIZE },
  };
}

/** The whole day with its title and the last column's tabs: the box the map opens fitted to. */
export function dayBox({ bounds }: Layout) {
  return { minX: -TAB_ROOM, minY: TITLE_TOP, maxX: bounds.width, maxY: bounds.height };
}
