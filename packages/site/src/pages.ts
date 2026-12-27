// Every text's page: where it is served, where its data is, and whether the live site has it.
// Plain values, since the Worker and the Vite config read them without loading any text's code.
// The Tanakh's comes first. wrangler.jsonc cannot read them; test/wrangler.test.ts checks it agrees.

export interface TextPage {
  name: string;
  /** Where the build writes its index.html, and where torahmap.org serves it. */
  path: string;
  /** Its folder under public/data/, or null for the Tanakh, whose data is at the top. */
  dataDir: string | null;
  /** Whether the live site, built from main, has it. Previews have every page. */
  live: boolean;
  /** Hosts that serve this page at their root. */
  hosts: readonly string[];
  /** It lives at hosts[0]: its path on torahmap.org redirects there, and the other pages' paths
   *  on its hosts redirect to torahmap.org. */
  ownHost?: true;
}

export const TANAKH = {
  name: 'tanakh',
  path: '/',
  dataDir: null,
  live: true,
  hosts: ['torahmap.org'],
} as const satisfies TextPage;

export const TALMUD = {
  name: 'talmud',
  path: '/talmud/',
  dataDir: 'talmud',
  live: true,
  hosts: ['talmud.torahmap.org'],
} as const satisfies TextPage;

export const EUAIACT = {
  name: 'euaiact',
  path: '/euaiact/',
  dataDir: 'euaiact',
  live: true,
  hosts: ['euaiact.torahmap.org'],
} as const satisfies TextPage;

export const IEEEVIS = {
  name: 'ieeevis',
  path: '/ieeevis/',
  dataDir: 'ieeevis',
  live: true,
  // Its first host, under danyelfisher.info, still serves it, so links to it keep working.
  hosts: ['ieeevis.torahmap.org', 'ieeevis.danyelfisher.info'],
  ownHost: true,
} as const satisfies TextPage;

export const LITURGY = {
  name: 'liturgy',
  path: '/liturgy/',
  dataDir: 'liturgy',
  live: true,
  hosts: ['liturgy.torahmap.org'],
} as const satisfies TextPage;

export const SIDDUR = {
  name: 'siddur',
  path: '/siddur/',
  dataDir: 'siddur',
  live: true,
  hosts: ['siddur.torahmap.org'],
} as const satisfies TextPage;

export const TEXT_PAGES = [TANAKH, TALMUD, EUAIACT, IEEEVIS, LITURGY, SIDDUR] as const;

/** Every page but the Tanakh's, which is the site's root. */
export const PAGES_BESIDE_TANAKH: readonly TextPage[] = TEXT_PAGES.filter(
  (page) => page !== TANAKH,
);

export type TextName = (typeof TEXT_PAGES)[number]['name'];

/** The page's path without its closing slash, as /talmud; '' for the root's. */
export const folderOf = (page: TextPage): string => page.path.slice(0, -1);
