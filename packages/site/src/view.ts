// What every text's site shares: where it lives, and how a view is titled.

import type { UrlState } from '@torahmap/link';
import { TANAKH, type TextPage } from './pages.ts';

/** The Tanakh's site, by name. */
export const SITE_NAME = 'Torahmap';
export const ORIGIN = 'https://torahmap.org';
/** Where a reader writes to the maps' maker. */
export const MAKER_EMAIL = 'danyel@torahmap.org';
/** Where the Tanakh's map is served, under the site's address. */
export const TANAKH_PATH = TANAKH.path;
/**
 * The Tanakh's map at `query`, as another text's page links to it. Live links name the origin,
 * since on a text's own host a bare path reaches that text again.
 */
export const tanakhUrl = (query: string, live: boolean): string =>
  `${live ? ORIGIN : ''}${TANAKH_PATH}${query}`;

/**
 * A text's page at `query`, as another text links to it: at the root of its own host in a live
 * build, and at its path on the same host otherwise.
 */
export const hostedUrl = (
  page: TextPage & { hosts: readonly [string, ...string[]] },
  query: string,
  live: boolean,
): string => `${live ? `https://${page.hosts[0]}/` : page.path}?${query}`;

export const SEPARATOR = ' · ';

/** A view's title on any text's site: what it pins, then its search, then the site's name. */
export function viewTitle(siteName: string, pinned: string | null, state: UrlState): string {
  const search = state.searchParams?.search;
  return [pinned, search && `Search: ${search}`, siteName].filter(Boolean).join(SEPARATOR);
}
