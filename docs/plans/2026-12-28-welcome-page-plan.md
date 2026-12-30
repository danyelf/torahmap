# Welcome page implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task by task.

**Goal:** torahmap.org opens on a page that explains the maps and offers questions, and the Tanakh's
map moves to tanakh.torahmap.org.

**Architecture:** The Tanakh becomes a page like the others in `TEXT_PAGES`, with its own host. The
root `index.html` becomes the welcome page, plain HTML filled at build time from one list of
questions; the maps' shared template becomes `map.html`. The Worker redirects old view links.

**Tech stack:** TypeScript, Vite, Cloudflare Worker, Vitest, Playwright.

**Spec:** [2026-12-28-welcome-page.md](2026-12-28-welcome-page.md)

## Global constraints

- The rules in `AGENTS.md`, above all: say each thing once; tests check behavior, not reader text.
- The welcome page loads no map engine and no map data.
- Previews and the dev server serve every page at its path; only live builds link to the subdomains.
- Text Dating and the docs are not linked. The AI Act and IEEE VIS maps get no "Torahmap home".

## Review focus

- An old link with only tracking keys (`torahmap.org/?fbclid=x`) shows the welcome page (Task 2).
- An old story link (`/?story=tour&stop=intro`) redirects and opens its stop (Task 2).
- The Tanakh on a phone, too wide to fit at the smallest zoom, opens on its right edge, at Genesis (Task 1).
- Back from a map returns to the welcome page (Task 3).
- A question's link still works with JavaScript off (Task 3).

## Task 1: The Tanakh's map opens plain and whole

Every other map already opens fitted to the screen, and a link that names no zoom or place opens on
that camera. Only the Tanakh starts close in, so only it hides a question's pattern.

**Files:** `packages/engine/src/camera.ts`, `apps/talmud/src/text.ts`, `apps/tanakh/src/{map,camera,text}.ts`,
`packages/kit/src/contracts/text.ts`, `packages/shell/src/{main,viewState}.ts`; tests beside each.

**Produces:** `cameraToFitFromRight(box, viewport, range): Camera` in the engine, holding what the
Talmud's `startCamera` does now; `OpenText.stories.opensFirst?: false`, for a text whose map opens
without its story.

- [ ] Test `cameraToFitFromRight`: a box that fits is centered as `cameraToFit` does; one too wide at
      `range.min` has its right edge `FIT_MARGIN` inside the viewport.
- [ ] Implement it, and use it in the Talmud's `startCamera` and the Tanakh's.
- [ ] Give the Tanakh's stories their present camera: `stories.resolve` passes `createCamera(...)` to
      `resolveStops`, in place of the shell's initial camera. Test: a tour stop that names no camera
      resolves to the same camera as before.
- [ ] Test `opensFolded(link, visited, opensFirst)`: with `opensFirst` false, an empty link is folded for a
      first visit, and a stop link is not. Implement; the Tanakh sets `opensFirst: false`.
- [ ] Update the browser tests that expect the tour at the bare address. Run
      `pnpm test:layout tanakh talmud` and `pnpm test:loading tanakh`. Commit.

## Task 2: The Tanakh moves to its own address

**Files:** `packages/site/src/{pages,view,index}.ts`, `pages.ts`, `vite.config.ts`, `index.html` → `map.html`,
a new `index.html`, `build/contents.ts`, `apps/worker/src/index.ts`, `wrangler.jsonc`, the callers of
`tanakhUrl`, `scripts/print/views.ts`, `scripts/telemetry/query.sh`, `scripts/test-browser.ts`,
`test/browser/page.ts`, `test/loading/page.ts`, `README.md`, `docs/working-in-the-repo.md`.

**Produces:** `TANAKH = { path: '/tanakh/', hosts: ['tanakh.torahmap.org'], ownHost: true, … }`.
`PAGES_BESIDE_TANAKH`, `TANAKH_PATH` and `tanakhUrl` are gone: use `TEXT_PAGES`, `TANAKH.path` and
`hostedUrl(TANAKH, query, live)`. `pageAt(url): Page | undefined`, undefined for an address of no text.

- [ ] Worker tests, on the live hosts:
  - `torahmap.org/?search=x`, `/?story=tour&stop=intro` → 302 to the same query on `https://tanakh.torahmap.org/`
  - `torahmap.org/tanakh/?verse=Genesis.1.1` → 302 to `https://tanakh.torahmap.org/?verse=Genesis.1.1`
  - `torahmap.org/` and `/?fbclid=x` → the welcome page
  - `tanakh.torahmap.org/?verse=Genesis.12.1` → the Tanakh's page, its tags and `og:url` naming that link
- [ ] The same on a preview's host: `/?search=x` → `/tanakh/?search=x`, and `/tanakh/?verse=…` has its own tags.
- [ ] `test/wrangler.test.ts`: routes are every page's hosts and `torahmap.org`; worker-first paths are `/`,
      the papers' text and every page's folder.
- [ ] Implement. `linkPage` serves the Tanakh wherever it is; the root page redirects when
      `linkKind(readLink(…)) !== 'nothing'`.
- [ ] The saved queries read `torahmap.org,tanakh.torahmap.org` by default, so the Tanakh's history stays whole.
- [ ] The browser suites open `TANAKH.path` by default. Run `pnpm test`, then both suites with `--all`. Commit.

## Task 3: The welcome page

**Files:** create `apps/welcome/{package.json,src/questions.ts,src/page.ts,src/main.ts,src/welcome.css}` and
its tests; modify `index.html`, `vite.config.ts`, `scripts/test-browser.ts`; create `test/layout/welcome.spec.ts`.

**Produces:**

```ts
interface Question { id: string; ask: string; page: TextPage; query: string }
interface Section { name: string; hebrew: string; squares: string; picture: string; questions: Question[] }
export const SECTIONS: readonly Section[];
export function welcomeHtml(live: boolean, genesis: readonly number[]): string; // verses in each chapter
```

The words, sections and layout are the approved mockup's, `b2` in `mockups.mjs`; the questions and
what each opens are the spec's table. `welcomeHtml` runs at build time, so the page is whole without
JavaScript.

- [ ] Test that every query, read under its map's own link keys, is a view (the siddur's is empty) whose
      overlay that map has, and that Rabbi Yochanan and Reish Lakish are both read as picks.
- [ ] Test `welcomeHtml`: live links go to the subdomains, others to paths; question ids are unique.
- [ ] Implement the page and its styles.
- [ ] Layout test, on a desktop and a phone: nothing overflows sideways; each question is a link of at least
      44 px on a phone; following the first opens the Tanakh's map with its search on, and Back returns.
- [ ] Commit.

## Task 4: Its pictures

**Files:** `test/layout/shareCards.spec.ts`, `scripts/shots.ts`, `public/welcome/*.jpg`.

- [ ] Draw four Genesis pictures (plain, names of God, Verse Length, Echoes) and one map for each section, each
      from the question's own query in `SECTIONS`, framed to the whole map with no title cut off.
- [ ] Extend the pattern in `shots.ts` that finds redrawn cards to `public/welcome/`.
- [ ] Give every picture a width, height and `alt`; lazy-load those below the first screen. Look at both sizes. Commit.

## Task 5: The way back, and the counts

**Files:** `packages/kit/src/contracts/text.ts`, `packages/shell/src/{menu,main,analytics}.ts`, the three texts'
`site.ts`, `packages/telemetry/src/index.ts`, `apps/welcome/src/main.ts`, `scripts/telemetry/`.

**Produces:** `Site.home?: string`, the welcome page's address; events
`welcome_view { referrer, browser }` and `question_open { question }`.

- [ ] Test `menuHtml`: a site with `home` gets a link to it; one without gets none.
- [ ] Set `home` for the Tanakh, Talmud and liturgy: `/` on previews, `https://torahmap.org/` live.
- [ ] Schema tests for both events. `welcome_view` is its own event because older `page_view` rows from
      `torahmap.org` are the Tanakh's.
- [ ] Layout test: opening the page sends `welcome_view`, and a click sends `question_open` with its id.
- [ ] Add a saved query of opens per question over views. Commit.

## Task 6: See it, and open the pull request

- [ ] `pnpm test:ci`, `pnpm test:browser`, then walk the built page on a desktop and a phone: all nine questions,
      Back, and the menu's way home.
- [ ] `pnpm shots` for the welcome page and the Tanakh's opening; open the PR with `Closes #882`, the pictures and
      a **Tested** section.
- [ ] After merge, check what previews cannot show: `tanakh.torahmap.org` answers without a login, an old link
      redirects, and a link's preview still names its view.
