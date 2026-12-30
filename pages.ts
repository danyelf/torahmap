// Which text's page each address serves, for the Vite config. Imports only the texts' copy.

import { TEXT_PAGES, type TextName } from '@torahmap/site';
import type { PageCopy } from '@torahmap/kit/contracts/page.ts';
import { TANAKH_PAGE } from '@torahmap/tanakh/page.ts';
import { TALMUD_PAGE } from '@torahmap/talmud/page.ts';
import { EUAIACT_PAGE } from '@torahmap/euaiact/page.ts';
import { IEEEVIS_PAGE } from '@torahmap/ieeevis/page.ts';
import { LITURGY_PAGE } from '@torahmap/liturgy/page.ts';
import { SIDDUR_PAGE } from '@torahmap/siddur/page.ts';

export interface Page {
  path: string;
  copy: PageCopy;
  entry: string;
  /** The file of the page's own markup, from the root; without one it has the app's. */
  body: string;
}

const COPY: Record<TextName, PageCopy> = {
  tanakh: TANAKH_PAGE,
  talmud: TALMUD_PAGE,
  euaiact: EUAIACT_PAGE,
  ieeevis: IEEEVIS_PAGE,
  liturgy: LITURGY_PAGE,
  siddur: SIDDUR_PAGE,
};

/** Every text's page. */
export const PAGES: readonly Page[] = TEXT_PAGES.map(({ name, path }) => ({
  path,
  copy: COPY[name],
  entry: `/apps/${name}/src/main.ts`,
  body: `apps/${name}/body.html`,
}));

/** The page an address asks for, with or without its query and index.html; undefined for any other, as the welcome page's. */
export function pageAt(url: string): Page | undefined {
  const path = url.split('?')[0].replace(/index\.html$/, '');
  return PAGES.find((page) => page.path === path);
}
