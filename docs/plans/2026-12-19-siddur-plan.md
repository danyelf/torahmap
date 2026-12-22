# Siddur Implementation Plan

Status: carried out, in PR #777 (issue #762).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page at `/siddur/` that plays the Shabbat morning service on the Tanakh map: a trail of
the last five hops moving through every place the service quotes, in the order said, with ▶, a
scrubber and a one-line caption.

**Architecture:** One PR. The page has one clock and one frame loop. The clock says where in the
service it is; the lines and the colors are worked out from that position, and the camera steps
toward its target in the same loop. The page's `main.ts` holds the state as plain values and passes
it to the engine and to the siddur's own pure modules: the service file, the hops, the trail, the
pictures, the clock, the camera. The engine gains one verb on its pointer renderer.

**Tech Stack:** TypeScript, WebGL 2 (`packages/engine`), Vite, Vitest, Playwright
(`test/layout`), npm workspaces.

**Spec:** `docs/plans/2026-12-19-siddur-design.md`. Reference work: closed PR #771, branch
`issue-762`.

## Global Constraints

- Repo rules in `AGENTS.md` hold throughout: pure functions over classes, one responsibility per
  module, no circular dependencies; comments only for what code cannot say; no ticket numbers or
  dates in code; tests check behavior, never text readers see, counts from shipped data, or timing.
- Color changes go through the renderer's picture cross-fade (the `fade` uniform), set here from the
  position. Lines are the exception (`pointers.ts`).
- Look at any change to how squares are drawn at zoom 0.25 and 0.22, density 1.5 and 2, at rest and
  panning (moiré).
- The page never works out where it runs from its hostname.
- One service ships: `shabbat-morning`. The link carries `service=` and `at=` (a place number).
- Hop time about 0.8 s. Trail levels: newest hop 1, the one before 0.5, the oldest 0.2 (to tune).
  Catch-up: any seek reaches its target within about 1.5 s, and the trail covers every hop passed.
- Before the PR is handed over: `npm run format`, `npm run typecheck`, `npm test`, `npm run test:browser`,
  `npm run test:loading`.
- A preference, not a rule: state in shared modules is passed in and out or held in an explicit
  object. Where another shape is better, use it and say why in the PR.

## Review Focus

1. A seek across the whole service passes about four hops a frame: the trail must join up from one
   frame to the next, not flicker between unrelated places. Task 6.
2. Reversing mid-hop: lines and colors both run backwards, with no flash. Tasks 3 and 6.
3. A pan during playback: the camera must not move under the reader's hand while the last hop
   finishes. Task 9.
4. A line with one place, a line with 19, and two places at the same verse. Task 6.
5. The phone turning while playing keeps playing and refits the camera. Task 10.

---

Rebase `siddur-762` on main before Task 1.

### Task 1: the Tanakh's map, apart from its tools

**Files:**

- Create: `apps/tanakh/src/map.ts`; modify `apps/tanakh/src/text.ts` to spread it in `open`.
- Modify: `packages/kit/src/contracts/text.ts`: export `OpenText`.
- Modify: `packages/engine/src/mapPoint.ts` (`fitCanvas`); `packages/shell/src/main.ts` uses it for
  `resizeCanvas` and `canvasOrigin`. Nothing else in `createApp` changes.

**Interfaces:**

```ts
/** Sizes the canvas's pixels to its box on the page (the window's size where it has none), and
 *  returns that box: the origin `mapPoint` measures from. */
export function fitCanvas(canvas: HTMLCanvasElement, dpr: number): DOMRect;

/** The Tanakh's squares and what draws them, with its books for the rest of the text. */
export function tanakhMap(loaded: Loaded): {
  data: ReturnType<typeof structureFrom>;
  bounds: Bounds;
  map: Pick<OpenText<TanakhLayout>, 'items' | 'startCamera' | 'baseColor' | 'labels'>;
};
```

- [ ] **Step 1:** Move the code; no behavior changes. Run `npm run typecheck`, `npm test`,
      `npm run test:browser -- --all` and `npm run test:loading`. Expected: all pass, no layout
      differs.
- [ ] **Step 2:** Commit on its own.

### Task 2: the bare page

The gray Tanakh at `/siddur/`, before any playback, so what the build, the import tests and the
browser tests ask of a page is met first.

**Files:**

- Modify: `packages/site/src/pages.ts`: `SIDDUR = { name: 'siddur', path: '/siddur/', dataDir:
  'siddur', live: false, hosts: [] }`, added to `TEXT_PAGES`; `packages/site/src/index.ts` exports
  it.
- Create: `apps/siddur/package.json` (as `apps/ieeevis/package.json`, depending on
  `@torahmap/engine`, `kit`, `shell`, `site`, `tanakh`, `utils`), `apps/siddur/src/page.ts`
  (`SIDDUR_PAGE: PageCopy`), and add it to `COPY` in the root `pages.ts`.
- Modify: `index.html`: mark where the app's own markup starts and ends (the menu, panel, legend and
  popup). `pagePlugin` in `vite.config.ts` puts `apps/<name>/body.html` in its place where that
  file exists. Create `apps/siddur/body.html`. The head, `#no-webgl`, canvas and zoom buttons stay
  shared.
- Modify: `packages/shell/package.json` exports `./mapGestures.ts`; in `mapGestures.ts`, `find`
  returns a boolean as `stepHit` and `goTo` do, false leaving the keys to the browser.
- Modify: `test/package-imports.test.ts`: the siddur may import the Tanakh's code, and its entry
  never reaches `packages/shell/src/main.ts`, the Talmud's code or the AI Act's.
- Create: `apps/siddur/src/main.ts`, `apps/siddur/src/siddur.css` (with `--map-left: 0`, since the
  shell's styles leave room for its panel), `test/layout/siddur.spec.ts` with the state `siddur`.

`main.ts` checks for WebGL 2 before downloading and shows `#no-webgl` without it, draws the squares
in their base colors with the labels, opens on the whole map (`cameraToFit` over `bounds`, less the
insets, not `startCamera`, which opens close up), pans and zooms through `createMapGestures` (its
other intents do nothing or return false), refits the canvas on resize, and sets
`document.documentElement.dataset.loaded`, which the browser tests wait for.

- [ ] **Step 1:** Add the import-test case and the layout state. Run both; expected: fail.
- [ ] **Step 2:** Implement. Run `npm test` and `npm run test:browser -- --all`. Expected: pass, and
      every other page's layout is unchanged.
- [ ] **Step 3:** Commit.

### Task 3: lines drawn exactly as given

**Files:** Modify `packages/engine/src/pointers.ts`; test `packages/engine/test/pointers.test.ts`.

**Interfaces:**

```ts
export interface SetPointer {
  index: number;
  opacity: number;
  /** Where along it the line starts and how far it reaches, 0 to 1. */
  start: number;
  end: number;
  /** The arrowhead's strength, 0 to 1. */
  arrow: number;
}
/** On the renderer: draws exactly these, at once, and every other pointer at rest. */
set(shown: readonly SetPointer[]): void;
```

`set` writes the state buffer itself, bypassing the easing in `upload`, and clears everything
`grow` animates, so nothing fades out after it. A state row gains the start and the arrow; `upload`
writes 0 and the pointer's own `arrowAtEnd` there, so `grow` draws as before. `grow` and
`GrownPointer` do not change.

- [ ] **Step 1: Failing tests:** after `set([{ index: 0, opacity: 0.5, start: 0.3, end: 0.4, arrow:
      0.2 }])` the state buffer holds those values and `draw` returns false; after a second `set`
      without pointer 0, its opacity and its fading copy's are both 0; `set` after `grow` leaves
      nothing moving; `grow` alone fills start with 0 and arrow with the pointer's own.
- [ ] **Step 2–4:** fail, implement, pass; run `npm run test:browser` (Echoes and the EU AI Act
      unchanged). **Step 5:** commit.

### Task 4: the service file

**Files:**

- Move from branch `issue-762`: `scripts/overlays/liturgy/{download.sh,sections.txt,generate.ts}`
  to `scripts/siddur/`, and `data/overlays/liturgy/siddur-daat.json` to `data/siddur/`.
- Create: `apps/siddur/src/service.ts` (the file's types, free of the page, as #771's `data.ts`)
- Create: `apps/siddur/src/colors.ts` (from `issue-762`'s `liturgy/colors.ts`, unchanged)
- Create: `scripts/siddur/words.ts` (the word matching, pure, out of `generate.ts`)
- Output: `public/data/siddur/shabbat-morning.json`
- Test: `scripts/siddur/words.test.ts`, `test/siddur-data.test.ts`

**Interfaces:**

- Produces, in `apps/siddur/src/service.ts`:

```ts
export const SERVICE_FILE = (service: string) => `siddur/${service}.json`;

export interface Place {
  /** A run of consecutive verses of one chapter, in order; hops start and end at the first. */
  verses: string[];
  /** The line's Hebrew around this place's words, those from its verses marked. */
  words: string[];
  marked: number[]; // indexes into words
  cutBefore: boolean;
  cutAfter: boolean;
}

export interface ServiceLine {
  part: number;
  section: string;
  /** In the order said. */
  places: Place[];
}

export interface ServiceFile {
  parts: string[];
  lines: ServiceLine[];
}
```

- Produces, in `scripts/siddur/words.ts`:
  `lettersOf(word: string): string` (letters only, ו and י dropped, יהוה as ה),
  `wordsFrom(words: string[], verses: string[]): boolean[]` (pairs of neighbours, with a maqaf
  both splitting and joining words), and `saidOrder(words: string[], places: string[][], hebrewOf:
  (id: string) => string): string[][]` (places sorted by where their marked words first fall;
  those not found after, in the Tanakh's order).

- [ ] **Step 1: Failing tests** in `scripts/siddur/words.test.ts`:
  - `wordsFrom` marks `הַלְלוּיָהּ` in `הַלְלוּיָהּ. הַלְלוּ אֶת שֵׁם ה'` against Psalm 135:1's
    `הַ֥לְלוּ־יָ֨הּ ׀ הַֽ֭לְלוּ אֶת־שֵׁ֣ם יְהֹוָ֑ה`: all four words true.
  - `wordsFrom` marks `שֶׁעומְדִים בְּבֵית` against `שֶׁ֣֭עֹמְדִים בְּבֵ֣ית`: both true.
  - `wordsFrom` leaves a single shared word unmarked.
  - `saidOrder` on the words `ב ג . א ב` with places `[['A']]` (text `א ב`) and `[['B']]` (text
    `ב ג`) returns B before A; a place whose words are absent comes last.
- [ ] **Step 2:** Run `npx vitest run scripts/siddur/words.test.ts`. Expected: fail.
- [ ] **Step 3:** Implement `words.ts`; change `generate.ts` to write `ServiceFile` (no story, no
      overlay file), each line's places in `saidOrder`, each place's excerpt of at most 20 words
      starting just before its first marked word. It prints how many places were not found.
- [ ] **Step 4:** Run `node scripts/siddur/generate.ts`. Expected: it writes the file and prints
      the count; Hodu's places start I Chronicles 16:8, then Psalms 99:5, 99:9, 78:38, 40:12.
      Note the count for the PR.
- [ ] **Step 5: Data test** `test/siddur-data.test.ts`: every verse id exists in the Tanakh
      structure; every line has at least one place and every place at least one verse; parts
      appear in order; every `marked` index is inside `words`.
- [ ] **Step 6:** Run `npm test`. Expected: pass. Commit.

### Task 5: the hops

**Files:** Create `apps/siddur/src/hops.ts`; test `apps/siddur/test/hops.test.ts`.

**Interfaces:**

- Consumes: `ServiceFile` (Task 4), `Pointer` (engine), `lineColor` (Task 4's `colors.ts`).
- Produces:

```ts
/** Every place of the service in order, with its line. */
export interface Stop { line: number; place: Place }
export function stopsOf(file: ServiceFile): Stop[];

/** One pointer per hop: hop k goes from stop k-1 to stop k, colored by stop k's line, bowed, with
 *  an arrowhead, shown only while grown. Index k-1 in the list. */
export function hopPointers(stops: Stop[], at: (verse: string) => { x: number; y: number }): Pointer[];
```

- [ ] **Step 1: Failing tests:** two lines `[A, B]`, `[C]` give stops A, B, C and two hop pointers
      A→B and B→C, each with no `length` (none shown at rest) and `arrowAtEnd`; B→C has line 1's
      color.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 6: the trail and the pictures

**Files:** Create `apps/siddur/src/trail.ts`, `apps/siddur/src/picture.ts`; tests beside them in
`apps/siddur/test/`.

**Interfaces:**

- Consumes: `Stop[]` (Task 5), `SetPointer` (Task 3).
- Produces:

```ts
export const TRAIL_HOPS = 5;
/** The lines at `position`, `previous` being the position a frame ago: they cover the last
 *  `TRAIL_HOPS` hops and, when `previous` is more than one hop away, the hops passed since it,
 *  going back all but the one nearest `previous`. */
export function trailAt(position: number, previous: number, hops: number): SetPointer[];

export type VerseState = 'heard' | 'line' | 'head';
/** Each verse's state at a stop, by verse id; a verse not listed is unheard. */
export function statesAt(stop: number, stops: Stop[]): Map<string, VerseState>;
/** Its colors: gray, its part's color once heard, a standout with it in the line being said, and
 *  nearly white, tinted with it, at the head. */
export function pictureAt(states: Map<string, VerseState>, items: readonly TanakhLayout[],
  colorOf: (verse: string) => Color, unheard: (i: number) => Color): Picture<ItemColor>;
```

The trail covers one stretch of the service, `far` to `near`. With `passed = |position - previous|`
and `more = max(1, passed) - 1`:

- going forward, `near = position` and `far = position - 5 - more`;
- going back, `near = position + more` and `far = position - 5`;
- both held between 0 and `hops`.

Hop index `k` runs from stop `k` to `k+1`, and is drawn where that overlaps the stretch: `start =
max(0, far - k)`, `end = min(1, near - k)`. Its age is `max(0, near - (k + 1)) * 5 / (5 + more)`;
its opacity runs through 1, 0.6, 0.45, 0.35, 0.3, 0.3 at ages 0 to 5, and its arrow is `max(0, 1 - age)`.

At `h + f`, the page blends the picture at stop `h` into the one at `h + 1` by `f`.

- [ ] **Step 1: Failing tests:**
  - at rest at 10: hops 9→10 to 5→6 at opacity 1, 0.6, 0.45, 0.35, 0.3, all whole, the first alone
    with an arrow;
  - at 10.5: 10→11 with `end` 0.5 at opacity 1; 9→10 at 0.8, arrow 0.5; 5→6 with `start` 0.5;
  - 10.5 reached from 10.4 and from 10.6 give the same lines;
  - from 10 to 14 in one frame: every hop from 6→7 to 13→14 is drawn, opacity never rising with age;
    from 14 back to 10, every hop from 5→6 to 12→13;
  - at 0 there are no lines; at 1, one; at the last stop, five, all whole;
  - `statesAt`: the head's first verse is `head`; the rest of its line `line`; earlier lines'
    verses `heard`; later ones absent; a stop 5 after a stop 10 un-hears;
  - a one-place line, a 19-place line, and two consecutive stops at the same verse.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 7: the clock

**Files:** Create `apps/siddur/src/clock.ts`; test `apps/siddur/test/clock.test.ts`.

**Interfaces:**

```ts
export const HOP_MS = 800;
export interface Clock {
  readonly position: number;
  readonly playing: boolean;
  /** While not playing: where it is heading, and its top speed in stops per ms. */
  readonly target: number;
  readonly rate: number;
}
/** The clock `ms` later. Playing moves one stop per HOP_MS, up to `last`. Seeking moves at `rate`,
 *  slowing as it nears the target, so the trail shrinks back. */
export function tick(clock: Clock, ms: number, last: number): Clock;
export function play(clock: Clock, last: number): Clock; // at `last`, starts from 0
export function pause(clock: Clock): Clock; // on to the next stop, in the direction it was going
export function seek(clock: Clock, target: number): Clock; // stops playing
```

Seeking speed: `rate = max(1 / HOP_MS, distance / 1000)`, and at any moment `min(rate, max(1 /
HOP_MS, remaining / 80))`. End to end takes about 1.4 s.

- [ ] **Step 1: Failing tests**, ticking at 16 ms: playing for 800 ms moves one stop; seeking 0 →
      390 and 390 → 0 arrive exactly, within 1600 ms; the last ticks of a long seek pass less than
      one stop each; a new `seek` midway carries on from the position with no jump; playing stops
      at `last`; `play` at `last` starts at 0; `pause` mid-hop finishes that hop, and while seeking
      back it finishes backwards.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 8: playing

**Files:** Create `apps/siddur/src/bar.ts`, `apps/siddur/src/link.ts`; modify
`apps/siddur/src/main.ts`, `siddur.css`. Tests: `apps/siddur/test/link.test.ts`,
`apps/siddur/test/bar.test.ts`; layout states `siddur-hodu` (Hodu's fifth place, on the whole map)
and `siddur-phone-landscape`.

**Interfaces:**

- `link.ts`: `readLink(search: string): { service: string; at: number }` (unknown service or bad
  `at` falls back to `shabbat-morning`, 0) and `writeLink(state): string`.
- `bar.ts`: `createBar(container, file: ServiceFile, stops: Stop[], on: { play(): void; pause():
  void; seek(position: number): void }): { show(clock: Clock): void }`. The scrubber maps its width
  evenly over the stops, so each line is as wide as its places; its track is the stops' line
  colors. The caption shows the part, section and the head's first verse, then the place's words,
  marked words bright, with … where cut.
- `main.ts` holds what changes while the page is open:

```ts
interface Player {
  clock: Clock;
  camera: Camera;
  origin: DOMRect;
  /** The stop whose picture, and the next one's, the square buffer holds. */
  built: number;
}
```

Each frame, requested at most once at a time:

1. `tick` the clock by the time since the last frame.
2. If `floor(position)` is not `built`, `rebuildGeometry` with the pictures at that stop and the
   next, and keep it. After more than one stop in a frame, build only the nearer stop's picture.
3. Set `renderState.fade` to the fraction, or 0 with one picture.
4. `pointers.set(trailAt(position, previous, hops))`.
5. `render`, move the labels, `bar.show(clock)`.
6. Request another frame while the clock is moving, and one more once it stops, so the trail ends at
   five.

A grab, pan or zoom pauses. The link is written on pause. Under reduced motion the page draws
`floor(position)`, so it steps from stop to stop.

- [ ] **Step 1: Failing tests:** `readLink('?at=12')` gives `shabbat-morning`, 12;
      `readLink('?service=nope&at=x')` gives `shabbat-morning`, 0; clicking ▶ calls `play`; dragging
      the scrubber to its middle calls `seek` with the middle stop.
- [ ] **Step 2–4:** fail, implement `link.ts` and `bar.ts`, pass.
- [ ] **Step 5:** Wire `main.ts`. Run `npm run dev`, open `/siddur/`, press ▶, scrub both ways, pan.
      Expected: lines and colors move together, forwards and back; a drag to the end takes about
      1.5 s with the lines joined up; panning pauses; the current verse is easy to find in Hodu on
      the whole map.
- [ ] **Step 6:** Write the layout states, run `npm run test:layout -- -g siddur`. Expected: pass.
- [ ] **Step 7:** Commit.

### Task 9: the camera follows

It matters only once the reader has zoomed in: the page opens on the whole map and the camera never
zooms in by itself. So it comes after playback works.

**Files:** Create `apps/siddur/src/follow.ts`; modify `apps/siddur/src/main.ts`; test
`apps/siddur/test/follow.test.ts`.

**Interfaces:**

```ts
export interface Insets { top: number; right: number; bottom: number; left: number }
/** Where the camera should head so `places` (the head's line and the next stop) are on screen,
 *  widening from `from`; null when they already are. Never closer than `from`. `inset` is kept
 *  clear for the bar, the caption and the notch. */
export function cameraFor(from: Camera, view: Viewport, inset: Insets, places: readonly ItemBox[],
  range: ZoomRange): Camera | null;
/** The camera `ms` later on its way to `aim`: `lerpCamera` by `1 - exp(-ms / 200)`, and `aim` itself
 *  once within half a pixel of it. */
export function approach(camera: Camera, aim: Camera, view: Viewport, ms: number): Camera;
```

`Player` gains `aim: Camera | null`: where the camera is heading, null while the reader has the map.
Play and scrub set it to the camera; a grab, pan or zoom sets it to null, so the hop that is
finishing does not pull the map. In the frame, before drawing: `aim = cameraFor(aim, …) ?? aim`,
then `camera = approach(camera, aim, …)`. Another frame is also requested while the camera is not at
`aim`. Under reduced motion the camera goes straight to `aim`.

- [ ] **Step 1: Failing tests:** places inside the visible area less the insets give null; a place
      outside gives a camera showing it and all that `from` showed, never closer; a place only under
      the bar is outside; `cameraFor` from its own answer gives null; `approach` with a new `aim`
      every 16 ms tick still gets nearer each time, and reaches a fixed `aim` exactly.
- [ ] **Step 2–4:** fail, implement, pass.
- [ ] **Step 5:** On the dev server, zoom into Psalms and press ▶. Expected: the camera stays until a
      hop leaves the screen, then widens; it follows a long scrub; a pan mid-hop leaves the map where
      the hand put it.
- [ ] **Step 6:** Commit.

### Task 10: a phone held upright

**Files:** Create `apps/siddur/src/landscape.ts`, its CSS in `siddur.css`; test
`apps/siddur/test/landscape.test.ts`; a layout state `siddur-phone-upright`.

**Interfaces:**

```ts
/** On a phone held upright, the ⛶ over the map: a button that goes full screen and locks to
 *  landscape where the browser allows both, else the words to turn the phone. */
export function showLandscapeHint(container: HTMLElement, env: { fullscreen?: () => Promise<void>;
  lock?: (o: 'landscape') => Promise<void> }): void;
```

- [ ] **Step 1: Failing tests:** with both functions given, a button that calls `fullscreen` then
      `lock('landscape')`; with no `lock`, no button and the turn-the-phone words present (assert
      on the element, not its text); after the window turns (a `resize` with width > height),
      `main.ts`'s resize refits the camera with `cameraFor`.
- [ ] **Step 2–4:** fail, implement, pass, with the layout state.
- [ ] **Step 5:** Run `npm run test:browser`, then `npm run shots -- siddur siddur-hodu
      siddur-phone-landscape siddur-phone-upright`; embed the Markdown in the PR, commit the share
      card. Describe on the PR what to look at on the preview at `/siddur/` and `?at=` for Hodu.
- [ ] **Step 6:** Commit, push, and hand implementation off on the board with `--to-test`.
