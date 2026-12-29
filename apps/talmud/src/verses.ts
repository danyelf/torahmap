// Links to the Talmud's segments from the Tanakh's map, which loads this file and none of the
// Talmud map's own code.

import { bookToUrl } from '@torahmap/link';
import { hostedUrl, TALMUD } from '@torahmap/site';

/** The link's parameter naming the pinned square. */
export const SQUARE_KEY = 'at';

/** How close the map opens on a segment. */
const SEGMENT_ZOOM = '2.5';

/** Opens the Talmud's map with the segment at `place` of `tractate` pinned. */
export function segmentLink(tractate: string, place: string, live: boolean): string {
  const params = new URLSearchParams({
    [SQUARE_KEY]: `${bookToUrl(tractate)}.${place}`,
    zoom: SEGMENT_ZOOM,
  });
  return hostedUrl(TALMUD, `?${params}`, live);
}
