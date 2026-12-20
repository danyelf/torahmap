# The liturgy map: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** A preview-only page at `/liturgy/` that opens one day of the prayer service as a map of
sentences, with the day named by `?day=`, a picker to change days, three overlays, a popup and
search.

**Architecture:** A Python script, grown from the sketch, writes each day's `structure.json` and
`texts.json` to `public/data/liturgy/<day>/`. `apps/liturgy/` is a text for the shared shell, built
for one day: `createApp(liturgyText(day))`. The day survives in every link through a new `fixed`
field of `LinkKeys`, the one change to shared code.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright, `@torahmap/*` packages; Python 3 (standard
library only) and pytest for the script.

**Spec:** `docs/plans/2026-12-19-liturgy-map-design.md`. Read it before any task; the pictures it
refers to are on issue #770.

## Global Constraints

- The page is `live: false`: the live site does not build it. Previews do.
- Day slugs, in this order: `weekday`, `shabbat`, `yom-tov`, `rosh-hashanah`, `yom-kippur`. Names:
  Weekday, Shabbat, Yom Tov, Rosh Hashanah, Yom Kippur. No day, or an unknown one, opens `weekday`.
- Service slugs: `friday-night`, `maariv`, `kol-nidrei`, `shacharit`, `musaf`, `minha`, `neila`,
  `motzaei-shabbat`, `motzaei-yom-kippur`. Square ids are `<service slug>.<n>`, n from 0 within the
  service, the Torah reading's squares included.
- A prayer is 12 squares wide; a service's column holds up to 48 rows and breaks only between
  prayers; a prayer longer than 48 rows stays whole in one column.
- Labels and all reader-facing copy are English. Follow AGENTS.md's "Text readers see" and "Code and
  comments" rules: no ticket numbers or history in code.
- No assertions on reader-facing text, on counts from the shipped data, or on timing (AGENTS.md).
- Commit with plain `git commit`; the pre-commit hook runs Prettier, the type checker and Vitest.
- Python scripts run as `python3 -I`; tests as `python3 -m pytest <file>`.

## Review Focus

1. **A link to a square that is not in this day** (`?day=shabbat&at=neila.4`): the page opens the
   day with nothing pinned and no error. Test in Task 7.
2. **A link with an unknown day** (`?day=pesach`): opens the weekday, and the first link the page
   writes says `day=weekday`. Tests in Task 1 (link) and Task 3 (`dayFrom`).
3. **A story-stop link** keeps the day, though v1 has no stories. Test in Task 1.
4. **Search never finds a Torah reading square**, and its popup says "Torah reading" with no Hebrew
   missing-text error. Tests in Tasks 4 and 5.
5. **Every square's English piece exists**, so no popup shows an empty English. Test in Task 3.

---

### Task 1: The text's own keys in every link

**Files:**

- Modify: `packages/link/src/link.ts` (`LinkKeys`, `takenKeys`, `readLink`, `writeLink`)
- Test: `packages/link/test/link.test.ts`

**Interfaces:**

- Produces: `LinkKeys.fixed?: Readonly<Record<string, string>>`: key and value pairs written
  first in every link `writeLink` makes, story stops included. `readLink` ignores them (they never
  make a link name a view, and never land in `overlayParams` or `searchParams`). `takenKeys`
  reserves their keys, so an overlay cannot claim one.

- [ ] **Step 1: Write the failing tests** in a `describe('a text's fixed keys')`:

```ts
const fixed: LinkKeys = { ...keys, fixed: { day: 'yom-kippur' } };
it('writes them first in every link', () => {
  expect(writeLink({ overlayParams: {} }, fixed)).toBe('?day=yom-kippur');
  expect(writeLink({ overlayParams: {}, zoom: 2 }, fixed)).toBe('?day=yom-kippur&zoom=2');
});
it('writes them into a story stop', () => {
  expect(writeLink({ overlayParams: {}, story: 's', stop: 'a' }, fixed)).toBe(
    '?day=yom-kippur&story=s&stop=a',
  );
});
it('does not read them as naming a view', () => {
  expect(linkKind(readLink('?day=shabbat', fixed))).toBe('nothing');
});
it('writes its own value, whatever the link said', () => {
  expect(writeLink(readLink('?day=pesach&zoom=2', fixed), fixed)).toBe('?day=yom-kippur&zoom=2');
});
```

And one that an overlay param named `day` is not read when `fixed` has `day` (follow the existing
reserved-key test in the file for its shape).

- [ ] **Step 2: Run** `npx vitest run packages/link/test/link.test.ts`. Expected: the new tests
      FAIL.
- [ ] **Step 3: Implement** in `link.ts`. `writeLink` sets the fixed pairs on `params` before
      anything else, including before the story-stop early return.
- [ ] **Step 4: Run** the same command. Expected: all PASS. Then `npx tsc -b` (or the repo's
      typecheck script) is clean.
- [ ] **Step 5: Commit** `Let a text name link keys of its own, written into every link`.

---

### Task 2: The data script

**Files:**

- Create: `scripts/liturgy/build.py`, `scripts/liturgy/download.sh`,
  `scripts/liturgy/test_build.py`
- Create (generated): `public/data/liturgy/<day>/structure.json`, `.../texts.json` for the five days
- Delete: `experiments/liturgy/render.py`, `experiments/liturgy/sweep.py` (their pictures stay in
  `~/data/torahmap/retrospective/2026-12-18-liturgy-weekday/`; the history keeps the code)

**Interfaces:**

- Consumes: the raw Koren files in `~/data/torahmap/liturgy/raw/` (`koren`, `koren-rh`, `koren-yk`,
  each `.he.json` and `.en.json`); `public/data/all-texts.json`; `public/data/tanakh-structure.json`.
- Produces, per day, files whose shapes Task 3's `data.ts` declares:

```ts
// structure.json
{ day: DaySlug; services: Service[] }
Service  = { slug: string; name: string; sections: Section[] }
Section  = { name: string; prayers: Prayer[] }
Prayer   = { name: string; squares: Square[] }
Square   = {
  id: string;            // "shacharit.212"
  piece: number;         // index into texts.json's pieces
  row?: true;            // a row starts here
  repeats: number;       // times this day says it, capped at 5
  days: number;          // days of the five that say it, 1..5
  source?: { ref: string; part: 'torah' | 'prophets' | 'psalms' | 'writings' };
  reading?: true;        // a Torah reading placeholder square
}
// texts.json
{ he: Record<string, string>;            // square id → its Hebrew sentence; no reading squares
  pieces: { en: string; ref: string }[] } // ref: the piece's Sefaria reference, e.g.
                                          // "The Koren Shalem Siddur, Weekdays, Shacharit, Amida 3"
```

- `build.py` usage: `python3 -I scripts/liturgy/build.py [raw-dir]` (default
  `~/data/torahmap/liturgy/raw`). It writes the ten files and prints the report the sketch printed
  (squares, words and share quoted per day).

- [ ] **Step 1: Write failing tests** in `test_build.py` (import `build.py` with `importlib`, as
      `scripts/search/test_generate_lexeme_index.py` does):
  - `test_half_lines_are_squares`: `sentences('א ב ג / ד ה ו<br>ז ח ט / י כ ל')` gives four
    sentences.
  - `test_row_starts`: on a hand-made list of pieces, a row starts at a piece of four or more
    sentences and at the one after it, where verse meets prose, and at each stanza; a refrain of six
    words or fewer between stanzas does not start one.
  - `test_ids_count_within_a_service`: a two-service day gives ids `maariv.0..` and `shacharit.0..`,
    the reading block's squares counted.
  - `test_source_reads_ketiv_and_vowel_letters`: a sentence quoting Ps 145:16 matches `Psalms
145:16`, part `psalms`; a hand-listed quote in `QUOTES` matches its verse; a blessing formula
    matches nothing.
- [ ] **Step 2: Run** `python3 -m pytest scripts/liturgy/test_build.py`. Expected: FAIL (no module).
- [ ] **Step 3: Write `build.py`** from `experiments/liturgy/render.py`. Keep `DAYS` (now keyed by
      day slug, each service by its slug and English name), the reading, `prayers`, the row rules,
      `tanakh_index`, `match`, `source`, `QUOTES`. Drop the SVG drawing and `ROWS`/`STANZA_ROWS` choices
      (paragraph rows and stanza rows are now the only behavior). The column placement moves to Task
      3's TypeScript; the script only flags row starts. Write JSON with sorted keys and no randomness,
      so two runs give identical bytes.
- [ ] **Step 4: Write `download.sh`**: fetch the six Koren files from `$SEFARIA_EXPORT/json/Liturgy/`
      (source `scripts/sefaria-export.env`, as `download-texts.sh` does) into the raw folder. The
      paths are the ones already used to fill `~/data/torahmap/liturgy/raw/`; take them from that
      folder's files' `title`/`versionTitle` fields.
- [ ] **Step 5: Run** the pytest command. Expected: PASS.
- [ ] **Step 6: Run** the script twice, writing to the repo, and `git diff --stat` between runs is
      empty. Check the report's per-day square counts are within a few of the sketch's (weekday 1,733,
      Shabbat 2,258, Yom Tov 2,197, Rosh Hashanah 3,055, Yom Kippur 6,217); a large difference is a
      porting mistake.
- [ ] **Step 7: Commit** `Generate each day's liturgy data from the Koren texts`.

---

### Task 3: The page, the day, and the layout

**Files:**

- Create: `apps/liturgy/package.json` (as `apps/ieeevis/package.json`, name `@torahmap/liturgy`),
  `apps/liturgy/src/{days.ts,data.ts,layout.ts,page.ts,site.ts,collected.json}`
- Modify: `packages/site/src/pages.ts` (`LITURGY`, added to `TEXT_PAGES`), `pages.ts` (root: its
  `COPY` entry), `package.json` (the workspace dependency), `wrangler.jsonc` (`/liturgy`,
  `/liturgy/*` in `run_worker_first`), `test/page.test.ts` (the new page is at `/liturgy/`)
- Test: `apps/liturgy/test/days.test.ts`, `apps/liturgy/test/layout.test.ts`,
  `apps/liturgy/test/data.test.ts`

**Interfaces:**

- Consumes: Task 2's JSON shapes.
- Produces:

```ts
// days.ts
export type DaySlug = 'weekday' | 'shabbat' | 'yom-tov' | 'rosh-hashanah' | 'yom-kippur';
export const DAYS: readonly { slug: DaySlug; name: string }[];
export const DAY_KEY = 'day';
export function dayFrom(search: string): DaySlug;
// data.ts: Structure, Service, Section, Prayer, Square, Texts as in Task 2, and
export const structureFile: (day: DaySlug) => string; // `liturgy/<day>/structure.json`
export const textsFile: (day: DaySlug) => string;
// layout.ts
export interface SentenceItem extends MapItem {
  square: Square;
  service: Service;
  section: Section;
  prayer: Prayer;
}
export interface Layout {
  items: SentenceItem[];
  books: BookBox[];
  bounds: { width: number; height: number };
}
export function computeLayout(structure: Structure): Layout;
// page.ts
export const LITURGY_PATH: string;
export const LITURGY_PAGE: PageCopy;
```

- [ ] **Step 1: Write failing tests.**
  - `days.test.ts`: `dayFrom('?day=yom-kippur')` is `'yom-kippur'`; `dayFrom('')` and
    `dayFrom('?day=pesach')` are `'weekday'`.
  - `layout.test.ts`, on a hand-made `Structure`:
    - squares fill rows of 12, and a square with `row` starts a new one;
    - a column breaks only between prayers, at the first prayer that would pass 48 rows;
    - a prayer of 60 rows stays whole in one column;
    - each section after the first in a service starts one row lower than its predecessor ended;
    - the second service starts to the right of every column of the first;
    - every item's `id` is its square's id.
  - `data.test.ts`, the shipped data, for every day in `DAYS`:
    - each day's `structure.json` says its own `day`;
    - square ids are unique within a day, and each starts with its service's slug;
    - every square but a reading square has Hebrew in `he`, and `he` has no other ids;
    - every square's `piece` is an index into `pieces`;
    - `repeats` is 1..5 and `days` 1..5;
    - every `source.ref` names a verse that exists in `public/data/all-texts.json`.
- [ ] **Step 2: Run** `npx vitest run apps/liturgy`. Expected: FAIL.
- [ ] **Step 3: Implement** `days.ts`, `data.ts`, `layout.ts`. Square size, jitter and gaps follow
      `apps/ieeevis/src/layout.ts`; a column gap wide enough for a section's tab beside it, a wider one
      between services. `books`: one per section, with `section` the service's name, as IEEE VIS uses
      `createMapLabels`.
- [ ] **Step 4: Wire the page.** `LITURGY = { name: 'liturgy', path: '/liturgy/', dataDir: 'liturgy',
live: false, hosts: [] }`. `page.ts` and `site.ts` follow IEEE VIS's. Copy: name "Liturgy Map",
      a tagline saying it maps the prayer service of five days, the Koren siddur and machzorim on
      Sefaria as the source. No og image yet: point `image` at the Tanakh's until shots make one
      (Task 7).
- [ ] **Step 5: Run** `npx vitest run apps/liturgy test/page.test.ts test/wrangler.test.ts`.
      Expected: PASS.
- [ ] **Step 6: Commit** `The liturgy page: its address, its days, and where each sentence stands`.

---

### Task 4: The text: labels, popup, base color, and opening the page

**Files:**

- Create: `apps/liturgy/src/{text.ts,files.ts,baseColor.ts,mapTitle.ts,main.ts}`
- Test: `apps/liturgy/test/text.test.ts`

**Interfaces:**

- Consumes: Task 1's `LinkKeys.fixed`; Task 3's `DaySlug`, `dayFrom`, `computeLayout`,
  `structureFile`, `textsFile`.
- Produces: `liturgyText(day: DaySlug): MapText<SentenceItem, TermSettings>`; `main.ts` calls
  `createApp(liturgyText(dayFrom(location.search)))`. `link.fixed` is `{ [DAY_KEY]: day }`.
  `isReading(item: SentenceItem): boolean` in `baseColor.ts`. `createMapTitle(name, container)` as
  IEEE VIS's but with no icon; Task 6 makes it a picker.

- [ ] **Step 1: Write failing tests** in `text.test.ts`, with a hand-made `Loaded` holding a small
      structure and texts:
  - `liturgyText('shabbat').link.fixed` is `{ day: 'shabbat' }`, and `files.first` is
    `[structureFile('shabbat')]`;
  - `popupText` for a sentence gives its Hebrew, its piece's English, `ref` "<section> › <prayer>",
    and a `link` to `https://www.sefaria.org/` for its piece's ref;
  - `popupText` for a reading square gives `ref` "Torah reading" and empty Hebrew and English;
  - `baseRing` rings reading squares and no others.
- [ ] **Step 2: Run** `npx vitest run apps/liturgy/test/text.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `languages: [HEBREW, ENGLISH]`; `files.popup` gives `textsFile(day)`
      for both. `overlays: []` and a search stub until Tasks 5–6 (or Task 5's search directly, if
      done in order). `stories.list: []`; `goTo` empty, as IEEE VIS's. `labels` draws the map title
      (the day's name) and `createMapLabels(layout.books, ...)`, `sectionSide: 'top'`. The opening
      camera fits the whole day, as `programBox` does for IEEE VIS. `area(item)` gives service and
      section names. `site.aboutHtml` says what the map is: one day of the service, a square per
      sentence, five days to choose from with the title.
- [ ] **Step 4: Run** the tests. Expected: PASS. Then `npm run dev` (background; read its port) and
      open `/liturgy/?day=yom-kippur`: the day draws, labels sit beside their sections, a popup shows
      Hebrew and English. Stop the server by its PID.
- [ ] **Step 5: Commit** `The liturgy map: labels, popup and base color for one day`.

---

### Task 5: Search and the three overlays

**Files:**

- Create: `apps/liturgy/src/search.ts`,
  `apps/liturgy/src/overlays/{repeats.ts,sources.ts,days.ts,index.ts}`
- Modify: `apps/liturgy/src/text.ts` (overlays, search, the Sources line in the popup)
- Test: `apps/liturgy/test/search.test.ts`, `apps/liturgy/test/overlays.test.ts`

**Interfaces:**

- Consumes: `Square.repeats`, `.days`, `.source`, `.reading`; `isReading`.
- Produces: `LITURGY_OVERLAYS: Overlay<SentenceItem>[]` with ids `repeats`, `sources`, `days`;
  `liturgySearch`, `configureSearch` as the AI Act's `search.ts` exports them.

- [ ] **Step 1: Write failing tests.**
  - overlays: on a few hand-made items, `repeats` gives five distinct colors for repeats 1..5;
    `sources` gives each part its own color and the base color (null) to an unquoted square;
    `days` gives five distinct colors for 1..5; every overlay gives a reading square the reading
    color, not a value color.
  - search: built with `createTermSearch` over `texts.he` (the Hebrew language from
    `@torahmap/hebrew`, `hebrew()`) and each square's piece English; a Hebrew word finds the
    squares whose sentence holds it, ignoring vowels; an English word finds every square of the
    piece that holds it; no reading square is ever an entry.
  - popup: with the `sources` overlay on, a quoting square's popup carries the verse's ref in
    `refDetail`; with it off, it does not.
- [ ] **Step 2: Run** `npx vitest run apps/liturgy`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Each overlay is a fixed swatch legend, as IEEE VIS's `sections.ts`.
      Colors from the sketch: repeats `#c9ced4 #e6c229 #e8833a #c2257a #5b2a86`; days
      `#c9ced4 #b5e0cc #6cc3a0 #1b9e77 #0b5a43`; sources Torah `#c2412d`, Prophets `#2f6db5`, Psalms
      `#e6a817`, other Writings `#7a4fa3`. Legend lines: "Said once that day", "Twice", "3 times", "4
      times", "5 or more"; "Only on this day", "On 2 of the days" … "On every day"; "Torah",
      "Prophets", "Psalms", "Other Writings".
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `Search the liturgy, and color it by repeats, sources and days`.

---

### Task 6: Changing days

**Files:**

- Create: `apps/liturgy/src/dayPicker.ts`
- Modify: `apps/liturgy/src/mapTitle.ts` (the title becomes the picker's button), `apps/liturgy/src/
liturgy.css` (create) for the list
- Test: `apps/liturgy/test/dayPicker.test.ts`

**Interfaces:**

- Consumes: `DAYS`, `DAY_KEY`; the link's square key (`at`), `PAN_KEYS`, and `zoom`.
- Produces: `dayLink(search: string, day: DaySlug): string`: the query to load, with `day`
  swapped and the square, pan and zoom keys removed, all other keys kept in order.

- [ ] **Step 1: Write the failing test:**

```ts
expect(
  dayLink('?day=shabbat&search=x&overlay=sources&at=maariv.3&x=1&y=2&zoom=2', 'yom-kippur'),
).toBe('?day=yom-kippur&search=x&overlay=sources');
expect(dayLink('', 'shabbat')).toBe('?day=shabbat');
```

- [ ] **Step 2: Run** `npx vitest run apps/liturgy/test/dayPicker.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `dayLink`, and the picker: the title is a `<button>` that takes pointer
      events (the labels' layer takes none), opens a list of the five days with the current one marked,
      and each is a link to `LITURGY_PATH + dayLink(location.search, slug)`. Escape and a click outside
      close it; it can be reached and used from the keyboard. If it interferes with dragging the map,
      put the list in the ☰ menu instead and say so on the PR.
- [ ] **Step 4: Run** the tests. Expected: PASS. On the dev server, change from Shabbat with a
      search and the Sources overlay on to Yom Kippur: the search and overlay stay, the camera starts
      over.
- [ ] **Step 5: Commit** `Change the liturgy map's day from its title`.

---

### Task 7: Browser states, shots and the pull request

**Files:**

- Create: `test/layout/liturgy.spec.ts`
- Modify: `test/layout/app.ts` (`LITURGY_STATES`), `scripts/shots.ts` if it lists texts, the
  browser-suite list if `npm run test:browser -- --list` does not pick the spec up by itself

**Interfaces:**

- Consumes: everything above.

- [ ] **Step 1: Write the states and tests**, following `test/layout/ieeevis.spec.ts`:
      `liturgy-default` (`day=weekday`), one per day, `liturgy-repeats`, `liturgy-sources`,
      `liturgy-days` (on Yom Kippur), `liturgy-popup` (a pinned sentence), `liturgy-picker-open`.
      Plus:
  - `?day=shabbat&at=neila.4` opens Shabbat with no popup and no console error;
  - `?day=pesach` opens the weekday;
  - picking Yom Kippur from the title loads `?day=yom-kippur` with the search kept.
- [ ] **Step 2: Run** `npm run test:browser`. Expected: PASS.
- [ ] **Step 3: Run** `npm run shots -- liturgy-default liturgy-repeats liturgy-sources liturgy-days
liturgy-popup liturgy-picker-open` and the per-day states; commit the share cards it redraws.
- [ ] **Step 4: Update the design doc's status** to "Built, awaiting Danyel's review", and push.
- [ ] **Step 5: Open the PR** against main: what it is, what was decided (link the design doc), what
      was guessed, the shots' Markdown, and the preview link to open (`/liturgy/?day=yom-kippur`).
      Body ends `Closes #770`. Request Danyel's review.
