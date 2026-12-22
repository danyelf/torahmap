// What the liturgy map's page says before the map runs. Imported by the Vite config, so it imports no app code.

import { LITURGY, ORIGIN } from '@torahmap/site';
import type { PageCopy } from '@torahmap/kit/contracts/page.ts';

/** Where the liturgy page is served, under the site's address. */
export const LITURGY_PATH = LITURGY.path;

const SUMMARY =
  'Liturgy Map lays out the prayer services of five days as colored squares, each a sentence of the Koren siddur or machzor, each in a fixed place.';

export const LITURGY_PAGE: PageCopy = {
  name: 'Liturgy Map',
  tagline: 'A map of the prayer services of five days.',
  url: `${ORIGIN}${LITURGY_PATH}`,
  // The Tanakh's picture: the liturgy map has none of its own.
  image: {
    url: `${ORIGIN}/og-image.jpg`,
    alt: 'A map of squares, each a small colored square standing in a fixed place.',
  },
  noScript: SUMMARY,
  noWebGl: SUMMARY,
  textUrl: 'https://www.sefaria.org/texts/Liturgy',
  textSource: 'Sefaria',
};
