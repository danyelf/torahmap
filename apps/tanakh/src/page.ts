// What the Tanakh's page says before the map runs. Imported by the Vite config, so it imports no app code.

import { hostedUrl, ORIGIN, SITE_NAME, TANAKH } from '@torahmap/site';
import { TAGLINE } from '@torahmap/site/tanakh';
import type { PageCopy } from '@torahmap/kit/contracts/page.ts';

export const TANAKH_PAGE: PageCopy = {
  name: SITE_NAME,
  tagline: TAGLINE,
  url: hostedUrl(TANAKH, '', true),
  image: {
    url: `${ORIGIN}/og-image.jpg`,
    alt: 'The whole Hebrew Bible, Torah, Prophets and Writings, each verse a small square colored by how much commentary it has.',
  },
  noScript:
    'Torahmap draws all 23,000 verses of the Hebrew Bible, Torah, Prophets and Writings, as colored squares, each in a fixed place. Search, commentary and haftarah readings color the squares.',
  noWebGl:
    'Torahmap draws all 23,000 verses of the Hebrew Bible as colored squares, each in a fixed place.',
  textUrl: 'https://www.sefaria.org/texts/Tanakh',
  textSource: 'Sefaria',
};
