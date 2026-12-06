# Docs pages at torahmap.org/docs

Status: design, approved in conversation 2026-12-04; not yet built.

## Why

The About panel lists the controls and the sources and nothing more. Danyel wants a longer guide that
goes through the map one view at a time: what each view shows, how its numbers are worked out, and
examples. The search modes (substring, whole word, forms) get exact definitions, and Echoes gets an
explanation of how it is computed.

## Goals

- One page per view for the Tanakh map and for the Talmud map, plus a landing page for each.
- Every claim comes with an example: a screenshot of the map in that state, and a link that opens
  the live map in that state.
- Numbers and color scales on the pages come from the code that sets them, so a page cannot drift
  from the map, where that takes little machinery (see below).
- Danyel reviews every line of text before it goes public, and the pages stay hidden until he says
  they are ready.

## Non-goals

- Contributor docs. `docs/working-in-the-repo.md` and `docs/plans/` stay in the repo.
- Replacing the About panel. It keeps its Controls table. The docs may describe the controls too,
  wherever a page needs them: the rule in AGENTS.md is that the map's own panels and tabs do not
  each grow their own how-to hints, not that no other text may mention a control.
- Docs for the AI Act or VIS maps.
- A site generator, search across the docs, or versioned docs.

## What failure looks like even if it works

- A docs build so elaborate that it costs more to keep up than the pages are worth.
- Text Danyel never read reaching torahmap.org.
- Talmud docs that are public while the Talmud map is still private.

## Approaches considered

How an example is shown:

- **Screenshots linking to the live map (chosen).** Each example is a picture plus an "Open in the
  map" link in the share-link format. Pages load fast, work on a phone, and the pictures are redrawn
  by a script.
- **The live map embedded in each example.** Every embed would load the map's data. Browsers cap a
  page at roughly 16 WebGL canvases, and a small map hits the moiré the renderer is built to avoid.
- **A long panel inside the app.** Cramped, hard to link to one section, and not indexed by search
  engines.

How the text is written: **Markdown, turned into HTML at build time (chosen)**, over hand-written
HTML in `public/docs/`. It is easier to write and to review in a pull request, at the cost of one
dependency and a build step.

How legends get onto the pages: **drawn by the map's own legend code (chosen)**, over cropping them
out of the screenshots. A cropped legend is a blurry picture that a screen reader cannot read, and
it is only as current as the last redraw.

## Addresses

| Text   | Reader's address              | Where the files sit in the build |
| ------ | ----------------------------- | -------------------------------- |
| Tanakh | torahmap.org/docs/            | `/docs/`                         |
| Talmud | talmud.torahmap.org/docs/     | `/talmud/docs/`                  |

The Talmud's files sit under `/talmud/`, so the Cloudflare Access rule that already keeps
torahmap.org/talmud/* private covers them too. Nothing new is needed in Access.

**Worker change.** At present `rootPage` in `apps/worker/src/index.ts` maps only `/` on a text's
subdomain (talmud.torahmap.org) to that text's folder. Every other path is served from the same
place on every host, so talmud.torahmap.org/docs/ would serve the Tanakh docs. Extend it so that on
a subdomain listed in `SUBDOMAIN_PAGES`, `/docs` and `/docs/…` are served from `/<name>/docs/…`. Add
`/docs` and `/docs/*` to `run_worker_first` in `wrangler.jsonc` so the Worker sees those requests;
on torahmap.org they pass straight through to the static files. On a preview link (workers.dev)
there is no subdomain, so the Talmud docs are at `/talmud/docs/` there.

Claude's calls on the edges: on the VIS host, `/docs` redirects to torahmap.org/docs, the way
`movedTo` already sends `/talmud` there. euaiact.torahmap.org/docs is a 404 because that text has no
docs. Docs pages send no telemetry. `/docs` without the trailing slash has to reach the landing page
on every host; the builder checks this on a preview link.

## Pages

The Tanakh pages, in `docs/site/tanakh/`:

- `index.md`: what the map is (one square per verse, books in reading order, a chapter's ragged edge
  shows its length) and a list of the views.
- `search.md`: what counts as a word (a single letter never does, and neither do `{פ}` and `{ס}`),
  and the exact definitions of substring, whole word and forms. Forms is `meanings` in the code
  (`apps/tanakh/src/search/meanings.ts`). Each mode gets an example term that finds different verses
  than it does in the other two modes.
- One page per view on the menu: References, Trop, Haftarah, Verse Length, Echoes. Echoes explains
  the method in `scripts/overlays/echoes/echoes.ts`: two verses echo each other when they share a
  run of at least `MIN_WORDS` words, compared as dictionary words (spellings without points or
  accents where the parse names none). A verse takes the color of its farthest echo: same chapter,
  same book, same section of the Tanakh, or another section. Both constants are in `apps/tanakh/src/overlays/echoes/data.ts`.
  Formulas ("and the LORD spoke to Moses, saying") count like any other run; the page says so.
  `FORMULA_VERSES` is only a threshold for the reports beside the generator, so the page does not
  quote it.
- `stories.md`: what story mode is.
- Text Dating is off the menu (`docs/working-in-the-repo.md`), so it gets no page until it is back
  on.

The Talmud pages, in `docs/site/talmud/`: a landing page, search (whole words, with prefixes taken
only in the order the language stacks them), Rabbis, Dating, and the links to the Tanakh. The
builder confirms this list against the Talmud's menu.

Each view's page follows the same outline: one paragraph on what the colors show, the legend, a
screenshot with its link, how the numbers are worked out, examples, and what the view leaves out.

```
Echoes
──────
One paragraph on what the colors show.
[legend, drawn by the map's own code]
[screenshot: Genesis 1 with echoes on]     Open in the map →
How it is computed: short and exact, with numbers read from the code.
Example: "and the LORD spoke to Moses, saying"
[screenshot]                               Open in the map →
What it leaves out.
```

The pages use the map's fonts and colors, including the two Hebrew faces: David Libre for labels and
SBL Hebrew for verse text.

## What can go in the Markdown

Ordinary Markdown, which includes headings, lists, tables, links, images and code. The stories'
renderer in `storyPanel.ts` handles only bold, italic and links, so the docs need a real Markdown
library, chosen by the builder. The global `~/.npmrc` refuses any package published in the last
7 days. If the version the builder wants is that new, they stop and ask instead of overriding the
setting.

On top of that, four placeholders:

- `{{ai_draft}}` at the start of a paragraph, heading, list item or caption marks it as not yet
  reviewed. Danyel deletes the placeholder when he has edited the text. On dev and preview builds,
  marked text is shown with a tinted background and no label, so what is left to review is easy to
  see. The live build fails if any page it would publish still has one.
- `{{value <name>}}` prints a number from the code, such as `{{value echoes.minWords}}`. The names
  live in one table in the docs build, and each entry imports its constant (`MIN_WORDS` and so on)
  from where the map defines it. An unknown name fails the build.
- `{{legend <view>}}` draws that view's legend with the same function the map uses, styled by the
  same CSS: for the Tanakh, `renderAxis`, `renderAxisWithZero` and the others in
  `apps/tanakh/src/overlays/legend.ts`; for the Talmud, `legendRow`, `swatchRow` and `legendHeading`
  in `packages/shell/src/overlays/swatchList.ts`, as `rabbis.ts` and `dating.ts` call them. Each
  legend is drawn as the map shows it with nothing picked; for Rabbis, that is the legend before a
  rabbi is chosen (Claude's call). Some legends depend on data the app loads (Verse Length's tick labels, for example). The
  builder chooses between loading that data at build time and drawing the legend in the page with
  the app's own loader. Either way, the legend has to come from the function the map calls and
  never from a copy. The legend on a docs page cannot be clicked.
- `{{example <id>}}` places a screenshot, its caption and its "Open in the map" link (below).

**Keep `{{value}}` and `{{legend}}` only if they are cheap.** During the build, measure how much code
each one takes. If a legend needs the app's data loaded or its loader running, or either
placeholder adds more than a small, self-contained piece to the build, drop it. Write the number in
the text, and let the screenshot carry the legend. Report what was measured and what was kept.

Every page starts with a header block, like the stories: `title`, `order`, `draft`.

## Examples and screenshots

Each example is written down once, in one list per text: an id, a share link (the query string the
map already reads and writes, `@torahmap/link`), a caption, and the screen size. `{{example <id>}}`
reads that entry.

A new script draws each example's screenshot from its link and screen size, and writes the pictures
into the repo next to the Markdown (compressed, WebP or JPEG). `npm run shots` cannot do this: it
draws only the named states in `test/layout/app.ts` and keeps its pictures out of main. The new
script starts its own Vite server and Playwright, the way the layout suite does, so an example needs
no layout state of its own (Claude's call). They are committed, because the build has to serve them and drawing them needs WebGL,
which a Cloudflare build cannot run. Danyel reruns the script when the map changes; it redraws
everything, or only the examples named.

"Open in the map" links use addresses relative to the site: `/?…` for the Tanakh and `/talmud/?…`
for the Talmud, so they work on torahmap.org, on the Talmud's host (whose files are also at
`/talmud/`), and on preview links.

## Hidden until ready

A page whose header says `draft: true` is built for `npm run dev` and for every preview, and left
out of the live build entirely, the same way `build.ts` already leaves out pages whose flag is off.
On live, the landing page lists only published pages. The Talmud docs follow the same rule, and on
top of it Cloudflare Access keeps everything under `/talmud/` private, published or not, for as long
as the Talmud map is private. They need no gate of their own. Preview links are public, so anyone who has a
preview link can read a draft. That is how Danyel reviews UI now, and it stays that way.

A page goes public when Danyel removes `draft: true`. A page cannot go public while it still has an
`{{ai_draft}}` placeholder, because the live build fails.

The About panel gets its "Docs" link in the change that makes the first page public, so the live map
never links to a page that is not there.

## How it is built

The docs are built inside the existing Vite build, not by a separate script. That lets legends
import their CSS the way the map does, and lets the dev server rebuild a page whenever its Markdown
changes. With the dev server running, Danyel edits a page and sees it reload.

## Tests

These check behavior, not text readers see:

- The Markdown-to-HTML step: `{{ai_draft}}` marks its block; an unknown `{{value}}`, `{{legend}}` or
  `{{example}}` fails; a live build fails on a published page with `{{ai_draft}}`; a draft page is
  absent from the live build and present in a preview build.
- The Worker: on talmud.torahmap.org, `/docs/x` is served from `/talmud/docs/x`; on torahmap.org,
  `/docs/x` is served from `/docs/x`; on a workers.dev preview, nothing is rewritten.
- The shipped docs are valid: every `{{example}}` id exists, every example has its picture, and
  every share link parses against its own text's link keys (the Tanakh's and the Talmud's differ).

## The first pull request

The build, the Worker change, the placeholders, the example script, and every page written in full,
with every paragraph marked `{{ai_draft}}` and every page marked `draft: true`. Danyel reviews it on
the preview link.

## Left to the builder

- The Markdown library (within the 7-day rule above).
- Build-time or in-page legends, for the legends that need data.
- Whether the docs pages become build inputs of their own or are written out by a plugin.
- The picture format and size.
- The exact folder for the Markdown and pictures, if `docs/site/` turns out awkward.
- Confirming the Talmud page list against the Talmud's menu.

## What the build settled

- Markdown: `marked`. Pages are written out by a Vite plugin (`packages/docs/vite-plugin.ts`), not
  added as build inputs. Pictures are JPEG, which Playwright writes without a converter.
- `{{value}}`: **kept.** About 30 lines in all: an inline extension in `render.ts`, the table in
  `docsValues.ts` at the root, and passing it through the plugin. The constants import cleanly into
  the Vite config. It already earned its place: the shortest echo is `MIN_WORDS` = 4, while the
  Echoes slider opens at 5, so a number copied from a screenshot would have been wrong.
- `{{legend}}`: **dropped.** Every legend function imports its CSS, which the build's Node side
  cannot load, and the legends worth showing are computed from data: Verse Length's scale from the
  word count of every verse, Dating's rows from `dating.json`. Drawing them would mean loading that
  data at build time or running the app's loader in the page. The screenshots show the panel with
  its legend instead.
