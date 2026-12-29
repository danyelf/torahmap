// What the Tanakh's site calls itself.

import { homeUrl, MAKER_EMAIL } from '@torahmap/site';
import { describeLink } from '@torahmap/site/tanakh';
import type { Site } from '@torahmap/kit/contracts/text.ts';
import { TANAKH_PAGE } from './page.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import collected from './collected.json';

export const tanakhSite: Site = {
  page: TANAKH_PAGE,
  home: homeUrl(__LIVE__),
  direction: 'rtl',
  squareName: 'verse',
  email: MAKER_EMAIL,
  aboutHtml:
    '<p>A map of the whole Tanakh (Hebrew Bible); each verse is a square in a fixed location.</p>',
  credits: [
    {
      source: 'Miqra according to the Masorah',
      url: 'https://he.wikisource.org/wiki/%D7%9E%D7%A9%D7%AA%D7%9E%D7%A9:Dovi/%D7%9E%D7%A7%D7%A8%D7%90_%D7%A2%D7%9C_%D7%A4%D7%99_%D7%94%D7%9E%D7%A1%D7%95%D7%A8%D7%94',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      collected: collectedMonth(collected['hebrew-text']),
      note: 'The Hebrew text, from Hebrew Wikisource via Sefaria. Used by the Trop overlay and Hebrew search.',
    },
    {
      source: 'THE JPS TANAKH: Gender-Sensitive Edition',
      url: 'https://jps.org/books/the-jps-tanakh-gender-sensitive-edition/',
      license: 'CC BY-NC 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
      collected: collectedMonth(collected['english-text']),
      note: 'The English text, from the Jewish Publication Society via Sefaria. Used by English search.',
    },
  ],
  title: (link) => describeLink(link).title,
};
