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

/** Opens `day` at one of its squares, with the same search, overlay and zoom. */
export function squareLink(search: string, day: DaySlug, squareKey: string, id: string): string {
  const params = moved(search, day, squareKey, ['overlay', 'zoom']);
  params.set(squareKey, id);
  return `${LITURGY_PATH}?${params}`;
}

/** A link named `name` to `href()`, read again as the reader reaches for it: the page's address, which it may be built from, changes as they zoom and search. */
export function linkOnReach(name: string, href: () => string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.textContent = name;
  const aim = () => {
    link.href = href();
  };
  aim();
  for (const reach of ['pointerenter', 'pointerdown', 'focus']) link.addEventListener(reach, aim);
  return link;
}

/** From the Tanakh's map: opens `day` at a square that quotes it, with the Sources overlay naming the verse. */
export function quoteLink(day: DaySlug, id: string, live: boolean): string {
  const params = new URLSearchParams({
    [DAY_KEY]: day,
    [SQUARE_KEY]: id,
    overlay: SOURCES_OVERLAY_ID,
    zoom: QUOTE_ZOOM,
  });
  return hostedUrl(LITURGY, `?${params}`, live);
}
