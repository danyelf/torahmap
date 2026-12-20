// What the liturgy map's site calls itself.

import { viewTitle } from '@torahmap/site';
import type { Site } from '@torahmap/kit/contracts/text.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import { LITURGY_PAGE } from './page.ts';
import collected from './collected.json';

export const liturgySite: Site = {
  page: LITURGY_PAGE,
  direction: 'rtl',
  squareName: 'sentence',
  email: 'danyel@danyelfisher.info',
  aboutHtml:
    '<p>An interactive map of the prayer services of five days. Each square is one sentence of the Koren siddur or machzor.</p>',
  credits: [
    {
      source: 'The Koren Siddur and machzorim, on Sefaria',
      url: LITURGY_PAGE.textUrl,
      note: 'Hebrew and English of the services.',
      collected: collectedMonth(collected['koren-siddur']),
    },
  ],
  title(link) {
    return viewTitle(LITURGY_PAGE.name, link.square ?? null, link);
  },
};
