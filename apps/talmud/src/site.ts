// What the Talmud's site calls itself.

import { homeUrl, MAKER_EMAIL, viewTitle } from '@torahmap/site';
import type { Site } from '@torahmap/kit/contracts/text.ts';
import { parseTalmudId, talmudRef } from './layout.ts';
import { DAVIDSON_ENGLISH, DAVIDSON_HEBREW, WIKISOURCE } from './credits.ts';
import { TALMUD_PAGE } from './page.ts';

export const talmudSite: Site = {
  page: TALMUD_PAGE,
  home: homeUrl(__LIVE__),
  direction: 'rtl',
  squareName: 'segment',
  email: MAKER_EMAIL,
  aboutHtml:
    '<p>An interactive visualization of the Babylonian Talmud. Every segment has a fixed position.</p>',
  credits: [DAVIDSON_HEBREW, DAVIDSON_ENGLISH, WIKISOURCE],
  title(link) {
    const segment = link.square ? parseTalmudId(link.square) : null;
    return viewTitle(TALMUD_PAGE.name, segment && talmudRef(segment), link);
  },
};
