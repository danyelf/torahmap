# Siddur Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page at `/siddur/` that plays the Shabbat morning service on the Tanakh map: a snake of
three hops moving through every place the service quotes, in the order said, with ▶, a scrubber
and a one-line caption.

**Architecture:** One PR. The siddur page holds its own state (clock, camera, fade, canvas origin)
as plain values in its `main.ts` and passes them to the engine, as the engine's functions already
expect. Two small pure pieces move from `createApp` to the engine so both pages use them; the rest
is the siddur's own pure modules: the service file, the snake and the picture at a position, the
camera box, the player clock, the bar.

**Tech Stack:** TypeScript, WebGL 2 (`packages/engine`), Vite, Vitest, Playwright
(`test/layout`), npm workspaces.

**Spec:** `docs/plans/2026-12-19-siddur-design.md`. Reference work: closed PR #771, branch
`issue-762`.

## Global Constraints

- Repo rules in `AGENTS.md` hold throughout: pure functions over classes, one responsibility per
  module, no circular dependencies; comments only for what code cannot say; no ticket numbers or
  dates in code; tests check behavior, never text readers see, counts from shipped data, or timing.
- Every animated change to the map's colors goes through the renderer's picture cross-fade
  (`ColorLayer`, the `fade` uniform). Lines are the exception (`pointers.ts`).
- Look at any change to how squares are drawn at zoom 0.25 and 0.22, density 1.5 and 2, at rest and
  panning (moiré).
- The page never works out where it runs from its hostname.
- One service ships: `shabbat-morning`. The link carries `service=` and `at=` (a place number).
- Hop time about 0.8 s. Snake levels: newest hop 1, the one before 0.5, the oldest 0.2 (to tune).
  Catch-up: any seek reaches its target within 1.5 s, passing every place.
- Before each PR: `npm run format`, `npm run typecheck`, `npm test`, `npm run test:browser`,
  `npm run test:loading`.
- **Shared modules hold no app state.** A function takes the state it needs, or changes an object the
  page passed it (`Camera`, `RenderState`). A small object may keep one well-defined thing of its
  own behind a few verbs, as the fader keeps its timer. No module-level `let`. What the page shows
  and where it is live only in its `main.ts`.

## Review Focus

1. A seek across the whole service (place 0 to the last) must pass every place, not cut: covered in
   Task 7.
2. Reversing direction mid-hop (drag back while a hop grows) must un-grow it smoothly, with no
   flash: covered in Task 5 (the snake is a pure function of a fractional position).
3. A line with one place and a line with 47 must both play: covered in Task 5.
4. A place whose first verse is the same square as the next place's (a hop of zero length) must not
   break the snake: covered in Task 5.
5. The phone turning while playing must keep playing and refit the camera: covered in Task 9.

---

Rebase `siddur-762` on main before Task 1.

### Task 1: the pieces both pages use

What a map on a page needs, and where its state lives:

| Piece | State | Today | Change |
|---|---|---|---|
| Drawing | `RenderContext`, `RenderState`, held by the page | engine, passed in | none |
| Camera and glide | `Camera`, held by the page | engine, passed in (`animateCameraTo`) | none |
| Lines | the pointer renderer | engine, `createPointerRenderer` | Task 2 |
| Canvas size and origin | the origin, held by the page | inside `createApp` | `fitCanvas` |
| Cross-fade | its timer, inside the fader; the colors shown, held by the page | inside `createApp` | `createFader` |
| Tanakh's squares, colors, labels | none | inside `tanakhText.open` | `tanakhMap` |

**Files:**

- Modify: `packages/engine/src/mapPoint.ts` (`fitCanvas`)
- Create: `packages/engine/src/fader.ts`, exported from the engine's `index.ts`
- Modify: `packages/shell/src/main.ts`: `resizeCanvas` and `canvasOrigin` use `fitCanvas`; `fadeMap`
  starts the fader and `cancelFade` stops it, so `fadeFrame` and the frame loop go. `settle` stays.
- Create: `apps/tanakh/src/map.ts`; modify `apps/tanakh/src/text.ts` to spread it in `open`.
- Test: `packages/engine/test/fader.test.ts`

**Interfaces:**

- Produces, in the engine:

```ts
/** Sizes the canvas's pixels to its box on the page, and returns that box: the origin `mapPoint`
 *  measures from. Call when the canvas resizes. */
export function fitCanvas(canvas: HTMLCanvasElement, dpr: number): DOMRect;

export interface Fader {
  /** Fades between two pictures, in place of any fade still running. With `ms` 0 it is done at once. */
  start(from: Picture, to: Picture, options: { ms: number; easing: EasingName; onDone?: () => void }): void;
  /** Ends the fade where it is, without `onDone`. */
  stop(): void;
}
/** Runs one cross-fade at a time, giving `show` what the map shows on each frame. It keeps only its
 *  timer: the caller holds the colors. */
export function createFader(show: (layer: ColorLayer) => void): Fader;
```

- Produces, in `apps/tanakh/src/map.ts`:

```ts
/** The Tanakh's squares, and what draws them, with its books for the rest of the text. */
export function tanakhMap(loaded: Loaded): {
  data: ReturnType<typeof structureFrom>;
  map: Pick<OpenText<TanakhLayout, unknown>, 'items' | 'startCamera' | 'baseColor' | 'labels'>;
};
```

- [ ] **Step 1: Failing tests**, with fake timers and animation frames: halfway through a `linear`
      fade `show` gets `t` 0.5 and the two pictures given; at the end `onDone` is called once and no
      frame is left waiting; `stop` midway means no more `show` and no `onDone`; `start` during a
      fade drops the first, whose `onDone` never comes; `ms: 0` calls `onDone` before `start`
      returns, and never `show`.
- [ ] **Step 2:** Run `npx vitest run packages/engine/test/fader.test.ts`. Expected: fail.
- [ ] **Step 3:** Implement, and switch `main.ts` and `text.ts` over; no behavior changes.
- [ ] **Step 4:** Run `npm run typecheck && npm test`, `npm run test:browser -- --all` and
      `npm run test:loading`. Expected: all pass, no layout differs.
- [ ] **Step 5:** Commit on its own, so it can be read apart from the siddur.

### Task 2: lines that pull in from their tail and are set, not animated

**Files:**

- Modify: `packages/engine/src/pointers.ts`
- Test: `packages/engine/test/pointers.test.ts`

**Interfaces:**

- Produces: `GrownPointer` gains three optional fields:

```ts
export interface GrownPointer {
  index: number;
  opacity: number;
  /** How far it has grown, 0 to 1, set at once rather than grown over GROW_MS. */
  at?: number;
  /** Where along it the line starts, 0 to 1: a line pulling in from its tail. */
  tail?: number;
  /** Overrides the pointer's own arrowAtEnd. */
  arrow?: boolean;
}
```

A pointer given `at` is drawn at exactly that state this frame; `grow` called every frame with
`at` set is how the player drives the snake. Without these fields, behavior is unchanged.

- [ ] **Step 1: Failing tests**, beside "keeps each pointer’s state beside its own ends":
  - `it('draws a pointer given at exactly that far grown, without growing it')`: grow
    `[{ index: 0, opacity: 1, at: 0.4 }]`, then `draw` returns false (nothing moving) and the
    state buffer holds grown 0.4 for pointer 0.
  - `it('draws a pointer given a tail from there on')`: grow `[{ index: 0, opacity: 1, at: 1, tail:
    0.3 }]`; the state buffer holds tail 0.3.
  - `it('lets a grown pointer drop its arrowhead')`: a pointer made with `arrowAtEnd: true`, grown
    with `arrow: false`, holds arrow 0 in its state.
- [ ] **Step 2:** Run `npx vitest run packages/engine/test/pointers.test.ts`. Expected: the three
      fail.
- [ ] **Step 3:** Implement: `FLOATS_PER_STATE` grows by tail and arrow; the shader starts the
      line at `tail` of its length and draws the arrowhead from the state, not the pointer.
- [ ] **Step 4:** Run the tests. Expected: pass. Run `npm run test:browser`. Expected: pass (Echoes
      and the EU AI Act lines unchanged).
- [ ] **Step 5:** Commit.

### Task 3: the service file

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

### Task 4: the hops

**Files:** Create `apps/siddur/src/hops.ts`; test `apps/siddur/test/hops.test.ts`.

**Interfaces:**

- Consumes: `ServiceFile` (Task 3), `Pointer` (engine), `lineColor` (Task 3's `colors.ts`).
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

### Task 5: the snake and the picture at a position

**Files:** Create `apps/siddur/src/snake.ts`; test `apps/siddur/test/snake.test.ts`.

**Interfaces:**

- Consumes: `Stop[]` (Task 4), `GrownPointer` with `at`, `tail`, `arrow` (Task 2).
- Produces:

```ts
export const LEVELS = [1, 0.5, 0.2] as const; // newest hop first

/** The hops at `position`: stop `floor(position)` is the head; the fraction is how far the next hop
 *  has grown. */
export function snakeAt(position: number, hops: number): GrownPointer[];

export type VerseState = 'unheard' | 'heard' | 'line' | 'head';
/** Each verse's state at `position`, by verse id; a verse not listed is unheard. */
export function statesAt(position: number, stops: Stop[]): Map<string, VerseState>;

/** The map's picture: colors by state, standout for line and head, halo for head. */
export function pictureAt(states: Map<string, VerseState>, items: readonly TanakhLayout[],
  colorOf: (verse: string) => Color, unheard: (i: number) => Color): Picture<ItemColor | null>;
```

At position `h + f` (head `h`, `0 ≤ f < 1`), hop index `k` joins stop `k` to `k+1`:

| Hop into | at | tail | opacity | arrow |
|---|---|---|---|---|
| `h+1` (only when `f > 0`) | `f` | 0 | `LEVELS[0]` | yes |
| `h` | 1 | 0 | `LEVELS[0] → LEVELS[1]` as `f` goes 0→1 | only when `f = 0` |
| `h-1` | 1 | 0 | `LEVELS[1] → LEVELS[2]` | no |
| `h-2` | 1 | `f` | `LEVELS[2]` | no |

- [ ] **Step 1: Failing tests:**
  - at position 10: hops into 10, 9, 8 at opacities 1, 0.5, 0.2, all `at: 1`, tails 0, only the
    one into 10 with an arrow;
  - at 10.5: hop into 11 at `at: 0.5`, opacity 1, arrow; into 10 at 0.75; into 8 with tail 0.5;
  - `snakeAt(10.5)` then `snakeAt(10.4)` (going back) differ only by those values, no hop added or
    dropped;
  - at 0 and 1 the snake has 0 and 1 hops; past the last stop it holds at the last;
  - `statesAt`: the head's verse is `head`; the other verses of the head's line are `line`; verses of
    earlier stops are `heard`; later ones are absent; going back from 10 to 5 makes stop 7's verses
    absent again;
  - a one-place line and a 47-place line both give the right head and line states;
  - two consecutive stops at the same verse: `statesAt` keeps it `head`, `snakeAt` gives the hop
    with `at` as usual.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 6: the camera box

**Files:** Create `apps/siddur/src/fit.ts`; test `apps/siddur/test/fit.test.ts`.

**Interfaces:**

- Consumes: `Stop[]`, engine `cameraToFit`, `boxAround`, `screenToWorld`, `Viewport`, `Camera`.
- Produces:

```ts
/** Where the camera should go so the head's line and the next stop are on screen, widening from
 *  where it is; null when they already are. Never closer than the camera now is. `inset` is the
 *  screen kept clear at the bottom for the bar and caption, and at the sides for the notch. */
export function cameraFor(camera: Camera, view: Viewport, inset: Insets, places: readonly ItemBox[],
  range: ZoomRange): Camera | null;
export interface Insets { top: number; right: number; bottom: number; left: number }
```

- [ ] **Step 1: Failing tests:** places inside the visible area (less the insets) give null; a
      place outside gives a camera whose visible area holds both it and the old visible area; the
      new zoom is never above the old; a place hidden only under the bar is outside.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 7: the player clock

**Files:** Create `apps/siddur/src/clock.ts`; test `apps/siddur/test/clock.test.ts`.

**Interfaces:**

```ts
export const HOP_MS = 800;
export const CATCH_UP_MS = 1500;
export interface Clock { position: number; target: number; playing: boolean }
/** The clock `ms` later: playing moves the target one stop per HOP_MS; the position moves toward
 *  the target at one stop per HOP_MS, or faster so as to arrive within CATCH_UP_MS. Stops at
 *  `last`. */
export function tick(clock: Clock, ms: number, last: number): Clock;
export const play = (clock: Clock, last: number): Clock; // at `last`, starts from 0
export const pause = (clock: Clock): Clock; // target becomes the position, rounded to the stop ahead
export const seek = (clock: Clock, target: number): Clock; // pauses
```

- [ ] **Step 1: Failing tests:** playing for 800 ms moves one stop; seeking 0 → 390 arrives within
      1500 ms of 16 ms ticks; ticked at 1 ms, the set of `floor(position)` seen covers every stop
      0–390; seeking back moves down the same way; playing stops at `last`; `play` at
      `last` returns position 0, playing; `pause` mid-hop finishes that hop and stops.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** commit.

### Task 8: the page

**Files:**

- Modify: `packages/site/src/pages.ts`: `SIDDUR = { name: 'siddur', path: '/siddur/', dataDir:
  'siddur', live: false, hosts: [] }`, added to `TEXT_PAGES`; `packages/site/src/index.ts` exports
  it.
- Create: `apps/siddur/index.html`, the canvas, zoom buttons and `#no-webgl` only, and give a
  `TextPage` an optional template that `vite.config.ts` reads in place of the root `index.html`,
  whose markup is the panels and popup of `createApp`.
- Modify: `packages/shell/package.json` exports `./mapGestures.ts`; in `mapGestures.ts` `find`
  becomes optional, and without it the Find keys stay the browser's.
- Modify: `test/package-imports.test.ts`: the siddur may import the Tanakh's code.
- Create: `apps/siddur/package.json` (as `apps/ieeevis/package.json`, depending on
  `@torahmap/engine`, `kit`, `shell`, `site`, `tanakh`, `utils`), `apps/siddur/src/page.ts`
  (`SIDDUR_PAGE: PageCopy`, its share card image redrawn by `npm run shots`), and add it to
  `COPY` in `pages.ts` at the root.
- Create: `apps/siddur/src/main.ts`, `apps/siddur/src/bar.ts`, `apps/siddur/src/bar.css`,
  `apps/siddur/src/link.ts`.
- Test: `apps/siddur/test/link.test.ts`, `apps/siddur/test/bar.test.ts`, a layout spec
  `test/layout/siddur.spec.ts` with states `siddur`, `siddur-hodu` (at Hodu's fifth place),
  `siddur-phone-landscape`.

**Interfaces:**

- Consumes: `fitCanvas`, `createFader`, `tanakhMap` (Task 1), Tasks 3–7; the engine's
  `createRenderContext`, `createRenderState`, `rebuildGeometry`, `render`, `animateCameraTo`;
  `createMapGestures` from the shell.
- Produces:
  - `link.ts`: `readLink(search: string): { service: string; at: number }` (unknown service or bad
    `at` falls back to `shabbat-morning`, 0) and `writeLink(state): string`.
  - `bar.ts`: `createBar(container, file: ServiceFile, stops: Stop[], on: { play(): void;
    pause(): void; seek(position: number): void }): { show(clock: Clock): void }`. The scrubber maps
    its width evenly over the stops, so each line is as wide as its places; its track is the
    stops' line colors. The caption shows the part, section and the head's first verse, then the
    place's words, marked words bright, with … where cut.
  - `main.ts` is the only module with state:

```ts
/** What changes while the page is open. */
interface Player {
  clock: Clock;
  camera: Camera;
  /** The colors on the map, kept up to date by the fader. */
  shown: ColorLayer;
  origin: DOMRect;
  stopGlide: (() => void) | null;
}
```

    `hopPointers(...)` goes to `setPointers` once. One frame function, requested at most once per
    frame: `tick` the clock; `grow(snakeAt(...), false)`; when the head changes, call `rebuildGeometry` with `flatten(shown)` and `pictureAt(...)` and
    start the fader between them over `min(HOP_MS, the time to the next stop)`; its `show` keeps
    `shown`, sets `renderState.fade` and requests a frame, and `onDone` rests on the new picture;
    `render`; move the labels. It asks for another frame while the clock or the lines are moving.
    `cameraFor` after each step while playing or seeking, through `animateCameraTo`, whose
    `onFrame` only requests a frame. Every pan, zoom or grab stops the glide and pauses. The link
    is written on pause. Under reduced motion fades and glides snap.

- [ ] **Step 1: Failing unit tests:** `readLink('?at=12')` gives `shabbat-morning`, 12;
      `readLink('?service=nope&at=x')` gives `shabbat-morning`, 0; the bar: clicking ▶ calls
      `play`, dragging the scrubber to its middle calls `seek` with the middle stop.
- [ ] **Step 2–4:** fail, implement `link.ts` and `bar.ts`, pass.
- [ ] **Step 5:** Implement `main.ts`, the site entry and the page copy. Run `npm run dev`, open
      `/siddur/`, press ▶, scrub, pan. Expected: the snake moves through Ma Tovu; panning pauses;
      ▶ glides the camera out; a drag to the end slithers there in about 1.5 s.
- [ ] **Step 6:** Write the layout states, run `npm run test:layout -- -g siddur`. Expected: pass on
      all four screens.
- [ ] **Step 7:** Commit.

### Task 9: a phone held upright

**Files:** Create `apps/siddur/src/landscape.ts`, its CSS in `bar.css`; test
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
