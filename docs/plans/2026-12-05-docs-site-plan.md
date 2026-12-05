# Docs pages Implementation Plan

Status: plan, 2026-12-05.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Markdown pages about each view, served at torahmap.org/docs and talmud.torahmap.org/docs,
hidden until Danyel publishes them.

**Architecture:** A new package, `@torahmap/docs`, turns `docs/site/<text>/*.md` into HTML. A Vite
plugin serves the pages from the dev server and writes them into the build. A script draws each
example's screenshot from its share link. The Worker serves `/docs/…` on a text's subdomain from
`/<text>/docs/…`.

**Tech Stack:** TypeScript, Vite plugin API, `marked`, Playwright, Vitest, Cloudflare Worker.

**Spec:** `docs/plans/2026-12-04-docs-site-design.md`

## Global Constraints

- Tanakh docs: build path `/docs/`. Talmud docs: build path `/talmud/docs/`, served at
  talmud.torahmap.org/docs/.
- Header block on every page: `title`, `order`, `draft`.
- `draft: true` pages are absent from the live build (`isLiveBuild` in `build.ts`) and present in
  dev and preview builds.
- `{{ai_draft}}` at the start of a block shows that block with a tinted background, **no label**. The
  live build fails on a published page that still has one.
- Unknown `{{example}}`, `{{value}}` or `{{legend}}` names fail the build.
- `{{value}}` and `{{legend}}` are kept only if cheap (Task 6 decides). If they are dropped, the
  number goes in the text and the screenshot carries the legend.
- `~/.npmrc` refuses packages published in the last 7 days. Never override it; stop and ask.
- Run Node 24. Use `npm`. Run Prettier before every commit.
- AGENTS.md rules for text readers see and for code comments apply to the pages and the code.
- No assertions on text readers see, on counts from shipped data, or on timing.

## Review Focus

- `/docs` with no trailing slash, on torahmap.org, on talmud.torahmap.org and on a preview: it
  should reach the landing page, not a 404 (Task 4 and Task 3's dev middleware).
- A page whose `{{ai_draft}}` is inside a list item or a caption: the tint applies to that item, and
  the live-build check still sees it (Task 1).
- An example whose picture file is missing, for instance a new example before the script has run:
  the dev page still renders and says the picture is missing; the validity test fails (Task 5).
- Editing a Markdown file with the dev server running: the page reloads with the change, with no
  restart (Task 3).
- A Talmud docs page's "Open in the map" link on a preview link, where there is no Talmud host:
  `/talmud/?…` opens the Talmud map (Task 5).

---

### Task 1: Render one page

**Files:**

- Create: `packages/docs/package.json` (`@torahmap/docs`, `exports` `.` → `./src/index.ts`,
  `./vite-plugin` → `./vite-plugin.ts`)
- Create: `packages/docs/src/render.ts`, `packages/docs/src/index.ts`
- Test: `packages/docs/__tests__/render.test.ts`
- Modify: root `package.json` (add `marked` to devDependencies)

**Interfaces:**

- Produces:
  ```ts
  interface PageHeader { title: string; order: number; draft: boolean }
  interface Example { id: string; link: string; caption: string; size: 'desktop' | 'phone' }
  interface RenderContext {
    examples: ReadonlyMap<string, Example>;
    pictureUrl(id: string): string | null; // null: no picture drawn yet
    mapUrl(link: string): string;          // '/?…' or '/talmud/?…'
  }
  interface RenderedPage extends PageHeader { body: string; hasDraftText: boolean }
  function renderPage(markdown: string, context: RenderContext): RenderedPage
  ```

- [ ] **Step 1: Write the failing tests** in `render.test.ts`:
  - `reads the header`: `title: Echoes`, `order: 5`, `draft: true` → those values.
  - `tints a block marked as draft text`: `{{ai_draft}} Some text.` → body has
    `<p class="ai-draft">` and no `{{ai_draft}}`; `hasDraftText` is true.
  - `tints a list item and leaves its neighbours alone`: two items, one marked → exactly one
    `<li class="ai-draft">`.
  - `has no draft text when nothing is marked` → `hasDraftText` false.
  - `places an example`: `{{example gen1}}` → body has an `<img>` with `pictureUrl('gen1')`, the
    caption, and an `<a href>` of `mapUrl(link)`.
  - `says when an example has no picture`: `pictureUrl` returns null → no `<img>`, with a link still
    present.
  - `refuses an unknown example`: `{{example nope}}` throws an error naming `nope`.
- [ ] **Step 2: Run** `npx vitest run packages/docs`. Expected: FAIL (module missing).
- [ ] **Step 3: Install** `marked`: `npm install -D marked`. If npm refuses because of
  min-release-age, stop and tell Danyel.
- [ ] **Step 4: Implement `renderPage`.** Parse the header the way `parseFrontmatter` in
  `packages/stories/src/parser.ts` does. If it can be imported without pulling in the story types,
  import it rather than copying it. Swap the placeholders with a `marked` extension or a pass over
  the tokens. Do not run regular expressions over the output HTML.
- [ ] **Step 5: Run** the tests. Expected: PASS.
- [ ] **Step 6: Commit** `Docs: render a page from Markdown`.

### Task 2: The set of pages a build holds

**Files:**

- Create: `packages/docs/src/site.ts`
- Test: `packages/docs/__tests__/site.test.ts`

**Interfaces:**

- Consumes: `renderPage`, `RenderContext` (Task 1).
- Produces:
  ```ts
  interface DocsText { name: 'tanakh' | 'talmud'; sourceDir: string; buildPath: '/docs/' | '/talmud/docs/'; mapPath: '/' | '/talmud/' }
  const DOCS_TEXTS: readonly DocsText[]
  interface BuiltDoc { file: string; html: string } // file relative to the build root, e.g. 'docs/echoes.html'
  function buildDocs(text: DocsText, sources: ReadonlyMap<string, string>, examples: readonly Example[], pictures: ReadonlySet<string>, live: boolean): BuiltDoc[]
  ```
  `index.md` becomes `index.html`. Every page is wrapped in one shared HTML shell: the map's fonts
  (the same Google Fonts links as `index.html`), `docs.css`, and a link back to the map.

- [ ] **Step 1: Write the failing tests:**
  - `leaves draft pages out of a live build`: two pages, one `draft: true`, `live: true` → one file.
  - `keeps draft pages in a preview build` → two files.
  - `refuses to publish draft text`: a page with `draft: false` and an `{{ai_draft}}` block,
    `live: true` → throws, naming the page.
  - `lists only the pages it holds on the landing page`: a live build's `index.html` links to the
    published page and not to the draft one, in `order`.
- [ ] **Step 2: Run** the tests to see them fail.
- [ ] **Step 3: Implement** `buildDocs`, and `packages/docs/docs.css`: the page layout, the Hebrew
  faces (David Libre for labels, SBL Hebrew for verse text), and `.ai-draft { background: … }`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `Docs: build the pages a build holds`.

### Task 3: Serve the pages from Vite

**Files:**

- Create: `packages/docs/vite-plugin.ts`
- Modify: `vite.config.ts` (add `docsPlugin(live)` to `plugins`)

**Interfaces:**

- Consumes: `buildDocs`, `DOCS_TEXTS` (Task 2).
- Produces: `function docsPlugin(live: boolean): Plugin`. In a build, `generateBundle` emits every
  `BuiltDoc`, `docs.css`, and each text's pictures (`docs/site/<text>/pictures/*`) under its
  `buildPath`. In dev, middleware answers `buildPath` (with or without the trailing slash and
  `.html`) by building that text's docs on request. A change under `docs/site/` sends a full reload,
  the way `storiesPlugin` watches its folder.

- [ ] **Step 1: Write one placeholder page** `docs/site/tanakh/index.md` (`draft: true`, one
  `{{ai_draft}}` paragraph) so there is something to serve.
- [ ] **Step 2: Implement** `docsPlugin` and register it.
- [ ] **Step 3: Verify the dev server:** start `npm run dev` as a background task, read its port,
  and run `curl -s localhost:PORT/docs/` and `curl -s localhost:PORT/docs`. Expected: both return the
  page HTML, with `class="ai-draft"`. Edit the Markdown, and confirm the dev server logs a reload.
- [ ] **Step 4: Verify a preview build:** `npm run build`, then `ls dist/docs`. Expected:
  `index.html` and `docs.css`.
- [ ] **Step 5: Verify a live build leaves drafts out:** run the build with `WORKERS_CI=1
  WORKERS_CI_BRANCH=main`. Expected: no `dist/docs/index.html`. Delete `dist` afterwards.
- [ ] **Step 6: Commit** `Docs: serve the pages from the dev server and the build`.

### Task 4: The Worker serves the Talmud's docs on its host

**Files:**

- Modify: `apps/worker/src/index.ts` (`rootPage`, `movedTo`, or one new function beside them)
- Modify: `wrangler.jsonc` (`run_worker_first`: add `/docs`, `/docs/*`)
- Test: `apps/worker/test/worker.test.ts`

- [ ] **Step 1: Write the failing tests**, using the existing `env()` and checking which URL
  `ASSETS.fetch` received:
  - `serves the Talmud's docs on its host`: `https://talmud.torahmap.org/docs/echoes` →
    `/talmud/docs/echoes`.
  - `serves the Talmud's docs landing page with or without the slash`: on talmud.torahmap.org,
    `/docs` → `/talmud/docs`, and `/docs/` → `/talmud/docs/`.
  - `passes the Tanakh's docs through`: `https://torahmap.org/docs/echoes` → unchanged.
  - `leaves a preview's paths alone`: `https://x.workers.dev/talmud/docs/` → unchanged.
  - `sends docs on the VIS host to the site`: `https://ieeevis.torahmap.org/docs/` → 302 to
    `https://torahmap.org/docs/`.
- [ ] **Step 2: Run** `npx vitest run apps/worker` to see them fail.
- [ ] **Step 3: Implement** by extending the subdomain mapping that `rootPage` already does, so
  `SUBDOMAIN_PAGES` remains the one list, and add `/docs` to the folders the VIS host sends away.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `Worker: serve each text's docs on its own host`.

### Task 5: Examples and their pictures

**Files:**

- Create: `docs/site/tanakh/examples.json`, `docs/site/talmud/examples.json` (arrays of `Example`)
- Create: `scripts/docs/draw-examples.ts`, run as `npm run docs:pictures -- [<text>] [<id>...]`
- Modify: `package.json` (the script entry)
- Test: `packages/docs/__tests__/shipped.test.ts`

**Interfaces:**

- Consumes: `Example`, `DOCS_TEXTS`.
- The script starts its own Vite server and headless Chromium with WebGL (copy the launch options
  from the layout suite's screenshot mode, `test/layout`). For each example it opens
  `mapPath + '?' + link` at the example's size (desktop 1440×900, phone 390×844), waits for the map
  to draw (the same readiness signal the layout suite waits on), and writes
  `docs/site/<text>/pictures/<id>.webp`. It stops its own server by PID.

- [ ] **Step 1: Write the failing test** `shipped.test.ts`. For each text:
  - every `{{example id}}` in its Markdown is in its `examples.json`;
  - every example has `pictures/<id>.webp`;
  - every link, read with `readLink(link, keys)` and that text's link keys (the Tanakh's from
    `@torahmap/overlay-catalog`, the Talmud's `TALMUD_LINK_KEYS`, exported if it is not already),
    names a view (`linkNamesAView`).
- [ ] **Step 2: Implement** the script, add two examples to the Tanakh list, and run it.
- [ ] **Step 3: Read two of the pictures** with the Read tool. Expected: the map has drawn, with the
  view the link names, not a blank or loading canvas.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `Docs: draw each example's picture from its share link`.

### Task 6: Measure `{{value}}` and `{{legend}}`

No production code until the measurement is in.

- [ ] **Step 1: Try `{{value echoes.minWords}}`:** a table in `packages/docs/src/values.ts` that
  imports `MIN_WORDS` from `apps/tanakh/src/overlays/echoes/data.ts`. Record whether the docs build
  can import it without pulling in CSS or browser code, and how many lines it took.
- [ ] **Step 2: Try `{{legend verse-length}}` and `{{legend dating}}`:** record what each legend
  function needs (data files, a loader, CSS imports) and how many lines the docs build would need to
  call it.
- [ ] **Step 3: Decide by the design's rule.** Keep a placeholder only if it is a small,
  self-contained piece that needs neither the app's data nor its loader. Implement what is kept, with
  tests in the style of Task 1 (unknown name throws, known name prints). Remove what is dropped.
- [ ] **Step 4: Write the measurements** in the design doc's "Left to the builder" section, as one
  line per placeholder: measured, kept or dropped.
- [ ] **Step 5: Commit** `Docs: keep (or drop) numbers and legends from the code`.

### Task 7: Write the pages

**Files:** `docs/site/tanakh/*.md`, `docs/site/talmud/*.md`, both `examples.json`, the pictures.

- [ ] **Step 1: Tanakh pages:** index, search, references, trop, haftarah, verse-length, echoes,
  stories. Read each view's code before writing about it: `apps/tanakh/src/overlays/*.ts`,
  `apps/tanakh/src/search/meanings.ts`, `packages/search/src/matching.ts`,
  `scripts/overlays/echoes/echoes.ts`. Every page is `draft: true`, and every block starts with
  `{{ai_draft}}`. Follow the outline in the design: colors, legend, picture, method, examples, what
  it leaves out. Search defines substring, whole word and forms, each with a term whose hits differ
  across the three modes. Confirm the difference by running the search in the dev server.
- [ ] **Step 2: Talmud pages:** confirm the views against the Talmud's menu
  (`apps/talmud/src/overlays/`), then write index, search, rabbis, dating, and the links to the
  Tanakh, in the same form.
- [ ] **Step 3: Draw** all the pictures with `npm run docs:pictures`, and read at least one per page.
- [ ] **Step 4: Run** `npx vitest run packages/docs`. Expected: PASS.
- [ ] **Step 5: Commit** `Docs: first draft of the Tanakh and Talmud pages`.

### Task 8: Hand it over

- [ ] **Step 1:** Run `npm run test:browser`. Expected: green, or only the known failures.
- [ ] **Step 2:** Push `docs-site` and open a PR against main (no draft). The body covers what the
  pages are, the Task 6 measurements, and the preview addresses to read: `/docs/` and
  `/talmud/docs/`. File an issue for the work first (labels: `enhancement`, `P2`, `general`), and
  put `Closes #N` in the body.
- [ ] **Step 3:** Once the preview link arrives, check `/docs`, `/docs/` and `/talmud/docs/` on it
  with curl.
- [ ] **Step 4:** Request Danyel's review.
