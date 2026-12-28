// Which segments cite each verse of the Tanakh, and links to them from the Tanakh's map, which
// loads this file and none of the Talmud map's own code.

import { bookToUrl } from '@torahmap/link';
import { hostedUrl, TALMUD } from '@torahmap/site';

/** Every citation of the Tanakh, by verse. */
export const VERSES_FILE = `${TALMUD.dataDir}/verses.json`;

export interface CitedVerses {
  tractates: string[];
  /** By the verse's id, then the tractate's number: each citing segment, as "2a.1", in order. */
  cited: Record<string, Record<number, string[]>>;
}

/** How close the map opens on a segment. */
const SEGMENT_ZOOM = '2.5';

/** Opens the Talmud's map with the segment at `place` of `tractate` pinned. */
export function segmentLink(tractate: string, place: string, live: boolean): string {
  const params = new URLSearchParams({ at: `${bookToUrl(tractate)}.${place}`, zoom: SEGMENT_ZOOM });
  return hostedUrl(TALMUD, `?${params}`, live);
}
