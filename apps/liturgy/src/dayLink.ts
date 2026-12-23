// Links to a day's map, from another day's or from the Tanakh's.

import { VIEW_KEYS } from '@torahmap/link';
import { hostedUrl, LITURGY } from '@torahmap/site';
import { DAY_KEY, type DaySlug } from './days.ts';
import { LITURGY_PATH } from './page.ts';

/** The link's parameter naming the pinned square. */
export const SQUARE_KEY = 'at';

export const SOURCES_OVERLAY_ID = 'sources';

/** How close the map opens on a quotation. */
const QUOTE_ZOOM = '2.5';

/** The address `search` moved to `day`, keeping the view's keys named in `kept` and the search. */
function moved(search: string, day: DaySlug, squareKey: string, kept: string[]): URLSearchParams {
  const params = new URLSearchParams(search);
  for (const key of [squareKey, ...VIEW_KEYS]) if (!kept.includes(key)) params.delete(key);
  params.set(DAY_KEY, day);
  return params;
}

/** Opens `day` with the same search and overlay and a fresh camera. */
export const dayLink = (search: string, day: DaySlug, squareKey: string): string =>
  `${LITURGY_PATH}?${moved(search, day, squareKey, ['overlay'])}`;

/** The address `search` moved to one of `day`'s squares, with the same search, overlay and zoom. */
function movedToSquare(
  search: string,
  day: DaySlug,
  squareKey: string,
  id: string,
): URLSearchParams {
  const params = moved(search, day, squareKey, ['overlay', 'zoom']);
  params.set(squareKey, id);
  return params;
}

/** Opens `day` at one of its squares, with the same search, overlay and zoom. */
export const squareLink = (search: string, day: DaySlug, squareKey: string, id: string): string =>
  `${LITURGY_PATH}?${movedToSquare(search, day, squareKey, id)}`;

/** From the Tanakh's map: opens `day` at a square that quotes it, with the Sources overlay naming the verse. */
export function quoteLink(day: DaySlug, id: string, live: boolean): string {
  const view = new URLSearchParams({ overlay: SOURCES_OVERLAY_ID, zoom: QUOTE_ZOOM });
  return hostedUrl(LITURGY, `${movedToSquare(`${view}`, day, SQUARE_KEY, id)}`, live);
}
