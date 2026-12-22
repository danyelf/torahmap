// Links from one day's map to another's.

import { VIEW_KEYS } from '@torahmap/link';
import { DAY_KEY, type DaySlug } from './days.ts';
import { LITURGY_PATH } from './page.ts';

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
