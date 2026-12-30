// What the liturgy map's site calls itself.

import { homeUrl, MAKER_EMAIL, viewTitle } from '@torahmap/site';
import type { Site } from '@torahmap/kit/contracts/text.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import { LITURGY_PAGE } from './page.ts';
import collected from './collected.json';

export const liturgySite: Site = {
  page: LITURGY_PAGE,
  home: homeUrl(__LIVE__),
  direction: 'rtl',
  squareName: 'sentence',
  email: MAKER_EMAIL,
  aboutHtml:
    '<p>An interactive map of one day’s prayer services, from the Koren siddur and machzorim. Each square is a sentence. One of five days is shown: a weekday, Shabbat, Yom Tov, Rosh Hashanah or Yom Kippur.</p>',
  credits: [
    {
      source: 'The Koren Siddur and machzorim, on Sefaria',
      url: LITURGY_PAGE.textUrl,
      note: 'The Hebrew of the services.',
      collected: collectedMonth(collected['koren-siddur']),
    },
  ],
  title(link) {
    return viewTitle(LITURGY_PAGE.name, link.square ?? null, link);
  },
};
