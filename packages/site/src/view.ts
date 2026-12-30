// What every text's site shares: where it lives, and how a view is titled.

import type { UrlState } from '@torahmap/link';
import type { TextPage } from './pages.ts';

/** The site's name, and the Tanakh's map's. */
export const SITE_NAME = 'Torahmap';
export const ORIGIN = 'https://torahmap.org';
/** The welcome page, as a map links to it. */
export const homeUrl = (live: boolean): string => `${live ? ORIGIN : ''}/`;
/** Where a reader writes to the maps' maker. */
export const MAKER_EMAIL = 'danyel@torahmap.org';

/**
 * A text's page at `query`, as another text links to it: in a live build at the root of its own
 * host, or at its path on the site's where it has none, and otherwise at its path on the same host.
 */
export function hostedUrl({ hosts, path }: TextPage, query: string, live: boolean): string {
  if (!live) return `${path}${query}`;
  return `${hosts.length > 0 ? `https://${hosts[0]}/` : `${ORIGIN}${path}`}${query}`;
}

export const SEPARATOR = ' · ';

/** A view's title on any text's site: what it pins, then its search, then the site's name. */
export function viewTitle(siteName: string, pinned: string | null, state: UrlState): string {
  const search = state.searchParams?.search;
  return [pinned, search && `Search: ${search}`, siteName].filter(Boolean).join(SEPARATOR);
}
