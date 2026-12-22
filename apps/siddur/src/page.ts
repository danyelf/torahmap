// What the siddur's page says before the map runs. Imported by the Vite config, so it imports no app code.

import { ORIGIN, SIDDUR } from '@torahmap/site';
import type { PageCopy } from '@torahmap/kit/contracts/page.ts';

/** Where the siddur's page is served, under the site's address. */
export const SIDDUR_PATH = SIDDUR.path;

const SUMMARY =
  'Siddur Map shows the Shabbat morning service on the Tanakh, its verses drawn as small squares, each in a fixed place.';

export const SIDDUR_PAGE: PageCopy = {
  name: 'Siddur Map',
  tagline: 'The Shabbat morning service on a map of the Tanakh.',
  url: `${ORIGIN}${SIDDUR_PATH}`,
  image: {
    url: `${ORIGIN}/siddur-og-image.jpg`,
    alt: 'The Hebrew Bible as small squares, with one line of the Shabbat morning service hopping from Numbers to Isaiah to Micah, and the player beneath.',
  },
  noScript: SUMMARY,
  noWebGl: SUMMARY,
  textUrl: 'https://www.sefaria.org/Siddur_Ashkenaz',
  textSource: 'Sefaria',
};
