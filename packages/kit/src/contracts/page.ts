// A text's page: index.html, filled from its copy.

import { MAP_BACKGROUND } from '@torahmap/engine';
import { colorToCss, escapeHtml } from '@torahmap/utils';

/** The Torahmap's icon, at the root of every text's host. */
export const TORAHMAP_ICON = '/favicon.png';

/** What a text's page says before the map runs, and to link previews; plain text throughout. */
export interface PageCopy {
  name: string;
  tagline: string;
  /** The page's address once deployed. */
  url: string;
  /** The link preview's picture. */
  image?: { url: string; alt: string };
  /** The tab's icon, if not the Torahmap's. */
  icon?: string;
  /** What the map is, to a browser that runs no script. */
  noScript: string;
  /** What the map is, ahead of why this browser cannot draw it. */
  noWebGl: string;
  /** Where the text can be read meanwhile. */
  textUrl: string;
  /** Its name: the popup links each square to its page there. */
  textSource: string;
}

/** The size of a link preview's picture, in pixels. */
export const CARD = { width: 1200, height: 630 };

// The markup of the app's panels, between its marks.
const APP = /^ *<!-- app -->\n([\s\S]*?)^ *<!-- \/app -->\n/m;

/**
 * `html` with each %PLACEHOLDER% filled from `copy`, its map run by the script at `entry`, and
 * `body`, where a page has markup of its own, in place of the app's.
 */
export function fillPage(html: string, copy: PageCopy, entry: string, body?: string): string {
  const preview = copy.image
    ? [
        `<meta property="og:image" content="${escapeHtml(copy.image.url)}" />`,
        `<meta property="og:image:width" content="${CARD.width}" />`,
        `<meta property="og:image:height" content="${CARD.height}" />`,
        `<meta property="og:image:alt" content="${escapeHtml(copy.image.alt)}" />`,
        '<meta name="twitter:card" content="summary_large_image" />',
      ]
    : ['<meta name="twitter:card" content="summary" />'];
  const fills: Record<string, string> = {
    SITE_NAME: escapeHtml(copy.name),
    TAGLINE: escapeHtml(copy.tagline),
    URL: escapeHtml(copy.url),
    ICON: escapeHtml(copy.icon ?? TORAHMAP_ICON),
    PREVIEW: preview.join(''),
    NO_SCRIPT: escapeHtml(copy.noScript),
    NO_WEBGL: escapeHtml(copy.noWebGl),
    TEXT_URL: escapeHtml(copy.textUrl),
    TEXT_SOURCE: escapeHtml(copy.textSource),
    ENTRY: escapeHtml(entry),
    MAP_BACKGROUND: colorToCss(MAP_BACKGROUND),
  };
  const page = html.replace(APP, (_, app: string) => body ?? app);
  return page.replace(/%([A-Z_]+)%/g, (whole, name: string) => fills[name] ?? whole);
}
