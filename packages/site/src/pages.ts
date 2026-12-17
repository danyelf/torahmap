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

export const TEXT_PAGES = [
  { name: 'tanakh', path: '/', dataDir: null, live: true, hosts: ['torahmap.org'] },
  {
    name: 'talmud',
    path: '/talmud/',
    dataDir: 'talmud',
    live: true,
    hosts: ['talmud.torahmap.org'],
  },
  {
    name: 'euaiact',
    path: '/euaiact/',
    dataDir: 'euaiact',
    live: true,
    hosts: ['euaiact.torahmap.org'],
  },
  {
    name: 'ieeevis',
    path: '/ieeevis/',
    dataDir: 'ieeevis',
    live: true,
    // Its first host, under danyelfisher.info, still serves it, so links to it keep working.
    hosts: ['ieeevis.torahmap.org', 'ieeevis.danyelfisher.info'],
    ownHost: true,
  },
] as const satisfies readonly TextPage[];

export type TextName = (typeof TEXT_PAGES)[number]['name'];

export function textPage<N extends TextName>(
  name: N,
): Extract<(typeof TEXT_PAGES)[number], { name: N }> {
  return TEXT_PAGES.find((page) => page.name === name) as Extract<
    (typeof TEXT_PAGES)[number],
    { name: N }
  >;
}

/** The page's path without its closing slash, as /talmud; '' for the root's. */
export const folderOf = (page: TextPage): string => page.path.slice(0, -1);
