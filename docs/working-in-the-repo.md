# Working in the repository

What AGENTS.md leaves out because most tasks don't need it.

## Features in brief

- How a search term is matched (substring, whole word, or forms) belongs to that term. Forms mode
  (`meanings` in the code) resolves a written form to the dictionary words it can be.
- The stories are the Markdown files in `packages/stories/markdown/`, built into the page; each
  one's header sets its title, description, `order` and `draft`. The dev server hot-reloads them.
- The URL carries the search, the overlay and its settings, the pinned verse, the camera and, while
  reading, the story and its stop (`@torahmap/link`, with the browser half in
  `packages/shell/src/urlState.ts`), so any view can be linked to. *Share* in the menu copies that
  link, or opens the share sheet on a touch screen; the tab's title names the view
  (`describeLink`).

## Which browser tests to run

`pnpm test:browser` reads the files changed since `origin/main` and runs the layout suite, the
loading suite or both, by the rules in `scripts/test-browser.ts`, and of each only the tests of the
texts the change belongs to. Run the loading suite by hand after changing what `main.ts` asks of
the loader and `viewFiles.ts` (the comment above `createLoader` lists it), or which files an
overlay or the search asks for.

Each suite runs twice: the tests on the fake map four at a time, then those that draw the real map
(tagged `REAL_MAP`, `test/browser/realMap.ts`) one at a time. `--map=fake` or `--map=real`
runs one half; GitHub runs each in a job of its own.

## The pre-commit hook

Read `.githooks/pre-commit` for how to bypass it deliberately. Once per clone, point git at it with
`git config core.hooksPath .githooks`.

Claude Code sets `core.hooksPath` to the primary checkout's `.githooks` whenever it makes a
worktree, so every worktree runs the primary checkout's hooks. A branch that changes `.githooks/`
tests its copy by running it directly.

## Layout tests

`pnpm test:layout` tests the interface for layout in a real browser, at four screen sizes, from
a phone to a desktop. It draws no map (see `test/browser/fakeMap.ts`), and checks every state in `test/layout/app.ts`: no control
off screen; the panel, the zoom buttons and the verse popup clear of each other, and the panel
clear of the map; no clipped text; on the touch screens (tablet and phone), touch targets at least
24×24 (WCAG 2.2 AA); the elements each state must show, shown in full; and, on the few checks
that read pixels, a map that actually drew. Text ending in a deliberate ellipsis counts as fitting. `test/layout/known.ts` lists the
failures accepted for now and why. `pnpm test:layout:shots` draws the real map with software WebGL and writes
`layout-report/index.html`, each state at its sizes side by side.

It runs on four workers, and is not part of the pre-commit hook.

`pnpm shots <state>...` draws the states a change touches on a desktop and a phone, pushes
the pictures to `refs/shots/<branch>` (main does not track them), prints the Markdown that embeds
them, and redraws the share cards in `public/`.

A link to one of the Tanakh's overlays previews as that overlay on the whole map, at its settings.
`pnpm build` draws these pictures into `dist/link-pictures/`; the names and the title on them are
`build/link-pictures/labels.png`, which `pnpm shots` redraws.

Cloudflare builds every pull request and gives it a public `workers.dev` link. The link arrives as
a comment from `cloudflare-workers-and-pages` (`gh pr view <n> --json comments`), which is also
where a failed build shows up.

## Loading tests

The map draws before its data and fills in as each file lands. `pnpm test:loading` tests that
in a real browser at a desktop's size, and at a phone's where a phone behaves differently.

The two browser suites take turns across the machine, whichever checkout starts them: a run waits,
saying for whom, until the one before it ends. `SUITE_LOCK=off` skips the wait.

## The site a browser suite runs against

Both browser suites build the site once into a temporary folder and serve it from the Playwright
runner itself, on a port the operating system picks (`test/browser/site.ts`, started by
`globalSetup`). The data in `public/` is read in place rather than copied. Nothing outlives the
run, and no other process can stop the server. The first refused connection stops the run. The
built page sends its analytics events to `/api/event`, which the server answers with an empty 204;
`recordEvents` in `test/browser/page.ts` reads them from those requests. Hence a change to
`vite.config.ts` can break either suite.

## Test harness

`http://localhost:5173/test-harness/` (`pnpm harness`) provides the search input flow on its
own, without the map. Source lives in `test-harness/`.

## Formatting

Prettier owns the formatting of the TypeScript, CSS, HTML and JSON in this repository. The version
is pinned exactly in `devDependencies`, because a minor Prettier release can legitimately change
its output, and a formatter that drifts between contributors is the problem it was brought in to
solve.

Two settings in `.prettierrc.json` were measured against the codebase rather than chosen by taste,
so the reformat moved as few lines as it could: `singleQuote` because committed source held 6995
single-quoted strings to 1112 double, and `printWidth: 100` because line lengths ran to a p99 of
100. `quoteProps: preserve` keeps the quotes on Hebrew object keys such as `'ך': 'כ'` in
`packages/hebrew/src/spelling.ts`, which Prettier would otherwise strip — they are valid
JavaScript identifiers, so nothing forces the quotes, but the letters are much easier to pick out
with them.

The bulk reformat is listed in `.git-blame-ignore-revs` so that blame keeps naming whoever last
wrote a line, instead of stopping at the commit that rewrapped everything at once. It takes
one setting, once per clone: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

Markdown and `data/`/`public/data/` are excluded from formatting; see `.prettierignore` for why.

## Project structure in detail

- `apps/` — each a pnpm workspace package with its own `test/`: `tanakh` (the Tanakh's map: its
  layout, labels, title, verse texts, search and `overlays/`), `talmud`, `euaiact`, `siddur` (which
  draws the Tanakh's map straight on the engine, without the app shell's `createApp`) and `worker`.
  Each text's `src/main.ts` is its page's entry, and each text exports every module at its own
  path, as `@torahmap/tanakh/layout.ts`, for the tools that use them.
- `index.html` — the welcome page, at the site's root; `apps/welcome` writes its body when it is built.
- `map.html` — every text's page; where each is served, its hosts and whether the live site has it
  are in `TEXT_PAGES` (`packages/site/src/pages.ts`). An app's `body.html`, where it has one,
  replaces the part between the `app` marks. The dev server and every branch's preview
  have every page.
- `test/` — that each package and app keeps to its imports and each page runs only its own text's
  code and what links it to another's map, the saved telemetry queries, the shell's tests that need
  a text's data, and the browser suites.
- `packages/`, as pnpm workspace packages:
  - `link` — reading and writing links, under each text's keys.
  - `utils` — small helpers that depend on nothing else here.
  - `engine` — drawing the squares, the camera, hit testing and the cross-fade, knowing nothing of
    any text. It touches the page only inside its functions and says `"sideEffects": false`, so
    the Worker, which reaches it through links and stories, bundles none of its drawing.
  - `shell` — the app shell, `createApp(text)`: what every text's page but the siddur's runs. An
    app imports it only in its `main.ts`.
  - `kit` — what a text and search build with: the contracts the shell reads (`contracts/`),
    data files and reporting (`data/`), legend rows, picks, map labels, text helpers and the
    shared controls, a folder each. The modules it offers are the ones its `package.json`
    exports, each at its own path, as `@torahmap/kit/contracts/overlay.ts`. A module belongs here when
    it holds none of the running app's state and is shared: a contract the shell reads, used by
    two of the shell, an app and search, or used by another kit module; a test checks the last two.
    One that fits no folder belongs in an app or in `utils`, or is a new purpose that gets its own
    folder.
  - `search` — a text's term search, `createTermSearch`: terms, matching through the languages a
    text gives it, results, marks and link. It knows no language but English, and the Tanakh's
    forms mode plugs into it as one extra mode.
  - `hebrew` — Hebrew's letters, points and word breaks, and Hebrew as search reads it.
  - `telemetry` — which column of an event holds what, for the page that sends it and the Worker
    that writes it, and who can have the map, which its mode column records.
  - `overlay-catalog` — each Tanakh overlay's name and link keys, and with the search's,
    `LINK_KEYS`: a Tanakh link's.
  - `stories` — how a story is written, and which are listed and opened by default; the Tanakh's
    own, compiled from Markdown by `generate.mjs`, at `@torahmap/stories/tanakh`.
  - `site` — the address, each text's page (`TEXT_PAGES`) and the view titles every text's site
    shares; at `@torahmap/site/tanakh`, what the Tanakh's site calls things: the site's name and
    tagline, and how a link is described.
    Each text's own copy is its `site` slot, `packages/kit/src/contracts/text.ts`.

  A package's Tanakh-only code sits behind its `/tanakh` entry, so the app shell can import the
  rest.
- `public/data/` — bundled verse texts, structure, and a directory for what only one part of the
  app reads: `overlays/commentary`, `overlays/haftarah`, `search/` for the lexeme index,
  `talmud/` for Talmud text, `siddur/` for the services the siddur's page plays.
- `data/` — see DATA_REGENERATION.md.
- `build/` — code that runs while the site is built, by `pnpm build`. A package's own generator
  stays in its package, as `packages/stories/generate.mjs` does.
- `scripts/` — what a person runs, never the build or the site: besides the data tooling, `demo/`,
  `talmud/` and the `telemetry/` queries.
- `experiments/` — prototypes that never shipped.
- `video/` — scripted video of the map: `pnpm rehearse` to time a script against your
  narration, `pnpm video <script.md>` to render it to MP4, `pnpm mix` to lay a recorded
  voiceover under it. `pnpm capture` turns views of the map into `story.md` stops or script
  scenes as you explore. See `docs/plans/2026-09-27-video-harness-design.md`.
- `scripts/print/` — `pnpm print` writes print-ready PDFs. See its README.

## Tech stack

TypeScript, Vite, WebGL 2, and a Cloudflare Worker that serves the site and receives its
telemetry.

## Deployment and telemetry

The Worker is configured in `wrangler.jsonc`; a deploy takes about a minute after a push to main.
Cloudflare's comment on a pull request has two preview links. Give out the branch one
(`<branch>-torahmap…`): the commit one stays on its commit after later pushes.
`scripts/prpreview.sh <pr>` serves a pull request's build locally instead of through its preview
link.

What the Worker serves is in `apps/worker/src/index.ts`; telemetry's client half is
`packages/shell/src/analytics.ts`. No cookies; browser storage holds only two settings, which
languages to show and whether this is a return visit. The dev server sends nothing.
`scripts/telemetry/report.sh` prints every saved query, `report-html.sh` beside it writes the same
to `telemetry-report/report.html`, and `usage.sh` writes a chart of page views per day to
`telemetry-report/usage.html`; all three need a Cloudflare account id and an API token.
A link's preview tags are in its page's source, on a PR preview too. Cloudflare Access keeps chat
apps' fetchers off PR previews, so how an app shows one is checked on the live site after merge.

## Data

Verse texts, structure and commentary counts come from [Sefaria](https://www.sefaria.org/). The
Hebrew lexeme index behind meanings-mode search comes from the
[ETCBC BHSA](https://github.com/ETCBC/bhsa) database, read through Text-Fabric. The haftarah
readings come from [hebcal's leyning tables](https://github.com/hebcal/hebcal-leyning). See
[DATA_REGENERATION.md](../DATA_REGENERATION.md) for updating data files.

After refactoring a generator, regenerate its output: an empty `git diff` shows that nothing
changed, across every row, where the tests sample a few. When one field should change, compare the
rest with `jq -S 'del(.field)'`. The lexeme index takes under a minute; its setup is in
[public/data/search/README.md](../public/data/search/README.md).

### IEEE VIS data

The VIS map, at https://ieeevis.torahmap.org (its page is `/ieeevis/` in the build; the Worker
serves it at that host's root, and at the root of its first host, https://ieeevis.danyelfisher.info,
and sends the other texts' pages to torahmap.org), reads
three files in `public/data/ieeevis/`, all from the
[ieeevis-scrape](https://github.com/danyelf/ieeevis-scrape) project's `scripts/build.py`:

- `structure.json`: the program (titles, authors, sessions, times, keywords). Committed.
- `cited.json`: every work the 2026 papers cite, with the papers citing it (titles, authors and years only). Committed.
- `texts.json`: the papers' text, 21 MB. **Never committed** (gitignored): copyright varies and the
  repository is public. The page does not read it; it reads `p.bin`, the same text gzipped and
  scrambled by `scripts/ieeevis/pack-texts.ts` (also gitignored), which `loadFile` unpacks
  (`packages/utils/src/packed.ts`). The deployed site serves `p.bin` from the R2 bucket
  `torahmap-ieeevis`, through the Worker, at the same path (`apps/worker`). The scrambling only
  keeps it from reading as a plain JSON file; it protects nothing, and `robots.txt` asks search
  engines to stay out of `/data/`.

To update, in the scrape's checkout (its raw downloads are in `~/data/ieeevis-scrape/`):

```bash
uv run --no-project python -I scripts/build.py data <torahmap checkout>/public/data/ieeevis
```

It writes the files into the checkout, not under `~/data/ieeevis-scrape/`, which holds only the raw
downloads. Commit `structure.json` and `cited.json`, after recording the date of the scrape's downloads with
`node scripts/stamp-collected.ts ieeevis ieeevis-program [YYYY-MM-DD]`. Then, from the torahmap checkout, pack the text and upload
it (needs `wrangler login`):

```bash
pnpm exec tsx scripts/ieeevis/pack-texts.ts
pnpm dlx wrangler r2 object put torahmap-ieeevis/p.bin \
  --file public/data/ieeevis/p.bin --content-type application/octet-stream --remote
```

The bucket is the one copy: the live site and every preview build read it, so there is nothing
to redeploy. A browser keeps its copy only until it next asks, since the Worker answers with an
ETag. To check the bucket is current, fetch it and compare:

```bash
pnpm dlx wrangler r2 object get torahmap-ieeevis/p.bin --remote --file /tmp/p-remote.bin
cmp /tmp/p-remote.bin public/data/ieeevis/p.bin && echo current
```

`wrangler dev` reads a separate local bucket; put a copy there with the upload command and
`--local` in place of `--remote`. The dev server and the browser suites read `p.bin` from
`public/data/ieeevis/`, so pack it in each checkout that runs them.

Its telemetry rows have the host `ieeevis.torahmap.org` (or `ieeevis.danyelfisher.info`, its first
host); the saved queries take the Tanakh's, `tanakh.torahmap.org` and, for its rows from before the
welcome page, `torahmap.org`, so run them with
`SITE_HOST=ieeevis.torahmap.org,ieeevis.danyelfisher.info` to read the VIS map's.
The Talmud map's rows have the host `talmud.torahmap.org`, or `torahmap.org/talmud` when its page
was opened under the site's own host (the Worker adds the folder, from the page's Referer). The
EU AI Act map sends no telemetry.
