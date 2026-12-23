// Free of CSS, so the browser tests and the script that builds the file can import it too.
import { type Color, hex } from '@torahmap/utils';

export const TEXT_DATING_FILE = 'text-dating.json';

/**
 * Earliest first. Two ColorBrewer ramps, dark to light in time: oranges before the exile, blues
 * from it on. The darkest steps stop short of ColorBrewer's own, which vanish against the map's
 * black.
 */
export const ERAS = [
  { id: 'pre_monarchic', name: 'Pre-Monarchic', yearsBCE: [1400, 1000], color: hex('#d94801') },
  { id: 'early_monarchic', name: 'Early Monarchic', yearsBCE: [1000, 722], color: hex('#fd8d3c') },
  { id: 'late_monarchic', name: 'Late Monarchic', yearsBCE: [722, 586], color: hex('#fdae6b') },
  { id: 'exilic', name: 'Exilic', yearsBCE: [586, 538], color: hex('#2171b5') },
  { id: 'persian', name: 'Persian Period', yearsBCE: [538, 331], color: hex('#6baed6') },
  { id: 'hellenistic', name: 'Hellenistic', yearsBCE: [331, 164], color: hex('#9ecae1') },
] as const satisfies ReadonlyArray<{
  id: string;
  name: string;
  yearsBCE: readonly [start: number, end: number];
  color: Color;
}>;

export type EraId = (typeof ERAS)[number]['id'];

export interface TextDatingFile {
  notes: string[];
  /** By book, chapter and verse: the verse's era and the index of its note. */
  books: Record<string, Array<Array<{ e: EraId; n: number } | null>>>;
}
