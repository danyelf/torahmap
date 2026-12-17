# One list of the texts' pages

**Issue:** #745
**Date:** 2026-12-16
**Status:** Built.

## Why

Which texts have a page, where each is served and whether the live site has it is written out in
five places. Adding or moving a text means editing all of them, and a missed edit still builds:
a page missing from `run_worker_first` in `wrangler.jsonc` never reaches the Worker, so its
redirects silently stop.

| Where | What it repeats today |
|---|---|
| `build.ts` | `BuiltPage`, `EXTRA_PAGES`: name, data folder, live |
| `pages.ts` | `PAGES`: path, copy, entry script |
| `vite.config.ts` | `PAGE_PATHS`, `PAGE_FILES`, one `pageAddressPlugin(...)` per page |
| `apps/worker/src/index.ts` | `OTHER_PAGES`, `SUBDOMAIN_PAGES`, `VIS_PAGE`, `VIS_HOST`, `VIS_HOSTS` |
| `wrangler.jsonc` | `run_worker_first` paths, a route per host |
| each app's `page.ts`, `data.ts` | `TALMUD_PATH`, `TALMUD_DATA_DIR`, `IEEEVIS_ORIGIN`, … |

**Done when** adding a text's page takes one entry in the list, its copy and entry script, and the
`wrangler.jsonc` lines a failing test names.

Non-goal: changing what any host or path serves. The Worker's tests (`apps/worker/test/worker.test.ts`)
stay as they are and must still pass; they pin the behaviour this change must keep.

## Approaches

1. **One list in `@torahmap/site`, everything else reads it; a test checks `wrangler.jsonc`.**
   (Recommended.) `site` already says where the site lives (`ORIGIN`, `TANAKH_PATH`), the Worker
   and every app already import it, and the new module imports nothing, so the Worker bundles no
   text's code and Vite can load it before the stories exist.
2. **The same list, and a script writes `wrangler.jsonc`'s two lists from it.** Buys not having to
   type the lines, at the cost of a generated config file with comments to preserve and a step to
   remember. The test in (1) already names the missing lines, so the script buys little.
3. **Leave every list where it is, add one test that they agree.** Cheapest, but adding a page
   still means five edits; it fails "done when".

## Design

### The list

`packages/site/src/pages.ts`, plain values, no imports, exported from `@torahmap/site`:

```ts
export interface TextPage {
  name: 'tanakh' | 'talmud' | 'euaiact' | 'ieeevis';
  /** Where the build writes its index.html, and where torahmap.org serves it. */
  path: string;
  /** Its folder under public/data/, or null for the Tanakh, whose data is at the top. */
  dataDir: string | null;
  /** Whether the live site, built from main, has it. Previews have every page. */
  live: boolean;
  /** Hosts that serve this page at their root. */
  hosts: string[];
  /** It lives at hosts[0]: its path on torahmap.org redirects there, and the other
   *  pages' paths on its hosts redirect to torahmap.org. */
  ownHost?: true;
}

export const TEXT_PAGES: readonly TextPage[] = [
  { name: 'tanakh',  path: '/',         dataDir: null,      live: true, hosts: ['torahmap.org'] },
  { name: 'talmud',  path: '/talmud/',  dataDir: 'talmud',  live: true, hosts: ['talmud.torahmap.org'] },
  { name: 'euaiact', path: '/euaiact/', dataDir: 'euaiact', live: true, hosts: ['euaiact.torahmap.org'] },
  { name: 'ieeevis', path: '/ieeevis/', dataDir: 'ieeevis', live: true,
    hosts: ['ieeevis.torahmap.org', 'ieeevis.danyelfisher.info'], ownHost: true },
];
```

As built, each entry is a named constant (`TANAKH`, `TALMUD`, `EUAIACT`, `IEEEVIS`) and
`TEXT_PAGES` is the list of the four, so an app imports its own entry instead of looking it up by
name.

This covers both shapes the issue asks about: the Talmud and the AI Act are at a path and at a
subdomain's root; the VIS map lives at its own hosts and its path elsewhere redirects.

### Who reads it

```mermaid
flowchart LR
  L["@torahmap/site<br/>TEXT_PAGES"] --> B[build.ts<br/>builtPages, unpublished]
  L --> V[vite.config.ts<br/>inputs, one address plugin per page]
  L --> W[Worker<br/>redirects, root pages, event folder]
  L --> P[pages.ts<br/>copy and entry, by name]
  L --> A[apps' page.ts / data.ts<br/>TALMUD_PATH etc. read from it]
  L -. test .-> J[wrangler.jsonc]
```

- **`build.ts`**: `BuiltPage` is `TextPage['name']`; `EXTRA_PAGES` goes, `builtPages` and
  `unpublished` read `TEXT_PAGES` (still taking a list, so `test/build.test.ts` keeps its fixtures).
  The rollup input key `main` becomes `tanakh`.
- **`vite.config.ts`**: `PAGE_PATHS` and `PAGE_FILES` are worked out from the list, and the plugins
  are `...pagesBesideTanakh.map(pageAddressPlugin)`.
- **`pages.ts`** stays a separate file, since it imports each text's copy and is loaded late on
  purpose. It keeps a map from name to copy; path comes from the list, and the entry script is
  `/apps/${name}/src/main.ts`, which is what all four are today.
- **The Worker**: `OTHER_PAGES` = paths of pages that are neither the root nor `ownHost`;
  `SUBDOMAIN_PAGES`/`rootPage` = look the host up in every page's `hosts`; `VIS_*` = the `ownHost`
  page. `SITE_HOST` stays from `ORIGIN`.
- **The apps** keep their named constants (`TALMUD_PATH`, `TALMUD_DATA_DIR`, `IEEEVIS_ORIGIN`, …)
  so their many callers and tests don't change, but each reads its value from the list.

### The `wrangler.jsonc` test

`wrangler.jsonc` is read by Cloudflare and cannot import anything, so a test
(`test/wrangler.test.ts`) reads it and checks:

- `routes` is exactly the set of every page's `hosts`, each a custom domain;
- `run_worker_first` is exactly `/`, the VIS papers' text path, and `/x` and `/x/*` for each
  page's path besides the root.

"Exactly" rather than "contains", so a removed page's lines are flagged too. The failure message
names the missing or extra lines.

## Left to the builder

- Parsing JSONC in the test (comments and trailing commas). The repo has TypeScript 7, whose JS
  API may not offer `parseConfigFileTextToJson`; if not, a small dev dependency such as
  `jsonc-parser`. Unchecked.
- Whether the Worker's papers' text path (`/data/ieeevis/p.bin`) moves next to the list. It is
  one value used in two places (the Worker and the test), so the test should import it from the
  Worker or both from one module.
- Names of the helpers that pick pages out of the list.
