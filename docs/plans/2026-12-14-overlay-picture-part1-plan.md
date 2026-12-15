# Overlays return one picture: plan for part 1

**Status:** Plan for building part 1 of `2026-12-14-overlay-picture.md` on this branch (PR #748).
Delete it in prep for merge.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every overlay says what it draws through one hook, `pictureFor`, in place of
`colorsFor`, `standoutsFor` and `halosFor`, and the map draws exactly what it draws today.

**Architecture:** `OverlayPicture` is a `Pick` of the engine's `Picture`. The shell's
`combineLayers` takes it whole, `toolsPicture` asks each tool once, and the hover and pin hooks
are renamed to say "picture".

**Tech stack:** TypeScript, Vitest, Playwright (layout shots).

**Spec:** `docs/plans/2026-12-14-overlay-picture.md`, "Part 1: the picture".

## Global constraints

- **Nothing a reader sees changes**, and neither do links, stories or telemetry.
- Every existing test keeps the values it expects; only the call that produces them changes.
- An overlay returns exactly the arrays its old hooks returned, including an all-`false`
  `standout` where it returned one: `combineLayers` creates `standout` whenever the overlay gives
  one, so dropping an all-false list would change the picture.
- Comments follow `AGENTS.md`: present tense, no ticket numbers.
- `.githooks/pre-commit` runs formatting, typecheck and tests, so every commit must compile.

## Review focus

1. **An overlay that returned standouts in only some cases.** Trop returns an all-false list with
   no mark picked; keep it, or the standout field appears and disappears differently. Covered by
   the identical-shots check in Task 5.
2. **Echoes' standout and halo are the same list.** Return two separate arrays (or the same one:
   `combineLayers` copies `halo`); either way the values must equal today's. Covered by
   `echoes.test.ts`.
3. **Search as a tool.** `termSearch` becomes `pictureFor` too, and `toolsPicture` must still take
   only its `colors`: every match stands out through `combineLayers`, not through the search's
   own picture. Covered by `combineLayers.test.ts`, "standouts".
4. **Citations forwarding.** It must forward the inner overlay's whole picture, halos included.
   New test in Task 3.
5. **Story blends.** `overlayBlender` reads the hover hook's presence to skip its cache; after the
   rename it must read `hoverChangesPicture`. Covered by `overlayBlender.test.ts`.

---

### Task 1: Baseline shots of the map

No code. This gives Task 5 something to compare with.

- [ ] **Step 1:** On this branch before any change, run `npm run test:layout:shots`, then copy
      `layout-report/shots/` to `/private/tmp/claude-501/s/419766915362/scratchpad/shots-before-1/`.
- [ ] **Step 2:** Run it again and copy to `.../shots-before-2/`.
- [ ] **Step 3:** `cmp` each pair of files. The files that are byte-identical across the two runs
      are the stable shots; write their names to `.../stable-shots.txt`. Only those count in
      Task 5. If fewer than half are stable, stop and report: the check would mean little.

### Task 2: `combineLayers` takes the overlay's picture

**Files:**
- Modify: `packages/shell/src/overlays/types.ts` (add `OverlayPicture`)
- Modify: `packages/shell/src/itemColoring.ts` (`combineLayers`, `toolsPicture`)
- Test: `test/combineLayers.test.ts`

**Interfaces:**
- Produces, in `packages/shell/src/overlays/types.ts`:
  ```ts
  /** What an overlay draws: a null color is the square's base color. */
  export type OverlayPicture = Pick<Picture<ItemColor | null>, 'colors' | 'standout' | 'halo'>;
  ```
- Produces:
  ```ts
  export function combineLayers(
    count: number,
    search: readonly (ItemColor | null)[] | null,
    overlay: OverlayPicture | null,
    base: (index: number) => ItemColor,
    nonMatchDim?: number,
    keepsBase?: number,
  ): Picture<ItemColor | null>;
  ```

- [ ] **Step 1:** In `test/combineLayers.test.ts`, change every call to the new signature: an
      overlay color list `cs` becomes `{ colors: cs }`, and the last two arguments (standouts,
      halos) move into it as `standout` and `halo`. Expected values stay as they are.
- [ ] **Step 2:** `npx vitest run test/combineLayers.test.ts` fails to typecheck or fails.
- [ ] **Step 3:** Change `combineLayers` to the signature above; its body reads
      `overlay?.colors`, `overlay?.standout` and `overlay?.halo` where it read the three arguments.
      In `toolsPicture`, build the overlay's picture from the old hooks for now:
      `{ colors, standout: tool.standoutsFor?.(args), halo: tool.halosFor?.(args) }`, leaving out
      a key whose hook is absent.
- [ ] **Step 4:** `npx vitest run test/combineLayers.test.ts test/verseColoring.test.ts` passes.
- [ ] **Step 5:** Commit: "combineLayers takes the overlay's picture".

### Task 3: One `pictureFor` hook

The type change and the overlays must land in one commit, since nothing compiles in between.

**Files:**
- Modify: `packages/shell/src/overlays/types.ts`: `colorsFor`, `standoutsFor`, `halosFor` go;
  `pictureFor` comes in their place, with the comment for `colorsFor` (null, `Color[]` stripes,
  focus) and the standout and halo comments folded into it.
- Modify: `packages/shell/src/itemColoring.ts`: `overlayColorsFor` goes; `toolsPicture` calls
  `pictureFor` once per tool, takes `.colors` from search and the whole picture from the overlay.
- Modify, each hook folded into one `pictureFor`:
  `packages/search/src/termSearch.ts`;
  `apps/tanakh/src/overlays/{trop,echoes,haftarah,references,text-dating,verse-length}.ts`;
  `apps/talmud/src/overlays/{dating,rabbis}.ts`;
  `apps/ieeevis/src/overlays/{citations,kinds,listOverlay,sections}.ts`;
  `apps/euaiact/src/overlays/{amendment,references}.ts`.
- Modify, tests and helpers (65 calls): every file `git grep -lE "colorsFor|standoutsFor|halosFor|overlayColorsFor" -- test apps/*/test packages/*/test`
  lists.
- Test: `apps/ieeevis/test/citations.test.ts` (new test).

**Interfaces:**
- Consumes: `OverlayPicture` (Task 2).
- Produces, on `OverlayMembers`: `pictureFor(args: ColorArgs<T, S, D>): OverlayPicture;`
- Produces: `toolsPicture` with its signature unchanged.

- [ ] **Step 1: Write the failing test** in `apps/ieeevis/test/citations.test.ts`:
      `it('draws everything the overlay it shows draws')`. Give Citations settings with a pick,
      call `citationsOverlay.pictureFor(args)`, and expect it to `toEqual` the shown inner
      overlay's `pictureFor` with the inner settings, and its `standout` to have at least one
      `true`.
- [ ] **Step 2:** It fails: `pictureFor` does not exist.
- [ ] **Step 3:** Change the type and `toolsPicture` as above, and give each overlay a
      `pictureFor`. An overlay that only colored returns `{ colors }`. Trop, Echoes, Rabbis and
      `listOverlay` work out their derived data once and return the lists their hooks returned.
      Citations forwards: `pictureFor: (args) => overlay.pictureFor({ ...args, settings })`.
- [ ] **Step 4:** Move the tests: `x.colorsFor(a)` becomes `x.pictureFor(a).colors`, and likewise
      `.standout` and `.halo`. `overlayColorsFor(o, a)` becomes `o.pictureFor(a).colors`; its
      "no overlay" test in `test/verseColoring.test.ts` goes, since `toolsPicture` covers that
      case. In `overlayHost.ts`, `getItemColor` reads `pictureFor`. Mock overlays in tests that
      set `colorsFor` set `pictureFor` returning `{ colors }`.
- [ ] **Step 5:** `npm run typecheck` and `npm test` pass.
- [ ] **Step 6:** `git grep -nE "colorsFor|standoutsFor|halosFor|overlayColorsFor" -- ':!docs'`
      prints nothing.
- [ ] **Step 7:** Commit: "Overlays return one picture".

### Task 4: Rename the hover and pin hooks

**Files:**
- Modify: `packages/shell/src/overlays/types.ts`, `packages/shell/src/itemColoring.ts`,
  `packages/shell/src/scrollytelling/overlayBlender.ts`,
  `apps/tanakh/src/overlays/{echoes,haftarah}.ts`, `apps/euaiact/src/overlays/references.ts`.
- Modify, tests: `apps/euaiact/test/overlays.test.ts`, `apps/tanakh/test/helpers/overlayHost.ts`,
  `apps/tanakh/test/unit/overlays/{echoes,haftarah}.test.ts`, `test/overlay-switching.test.ts`,
  `test/overlayBlender.test.ts`, `test/verseColoring.test.ts`.

**Interfaces:**
- Produces: `hoverChangesPicture` and `pinChangesPicture`, same parameters and meaning as
  `hoverChangesColors` and `pinChangesColors`. Their comment says the picture, not the colors.

- [ ] **Step 1:** Rename everywhere above, including `overlayHost`'s method of the same name and
      the test titles that name the hook.
- [ ] **Step 2:** `npm run typecheck` and `npm test` pass, and
      `git grep -nE "hoverChangesColors|pinChangesColors" -- ':!docs'` prints nothing.
- [ ] **Step 3:** Commit: "Name the hover and pin hooks for the picture".

### Task 5: Check nothing a reader sees changed, and hand off

- [ ] **Step 1:** `npm run test:layout:shots`; every shot in `stable-shots.txt` must be
      byte-identical to `shots-before-1/`. For any that is not, open both images and say whether
      the difference is in the map; a difference in the map is a bug to fix before going on.
- [ ] **Step 2:** `npm run test:browser` passes.
- [ ] **Step 3:** Push, and update the PR description: what part 1 changed, the checks and their
      results, and that the design doc's throwaway comparison script was replaced by the shots
      comparison (see below).
- [ ] **Step 4:** Board: `--gate implementation --state handed-off --to-test "…"`.

## Where this differs from the design doc

The design doc planned a throwaway script that records `toolsPicture` for every overlay over the
shipped data and compares the records. Loading four apps' data outside the browser means writing a
loader for each, and the browser already loads all of it. This plan compares instead:

- **The map as drawn:** every layout state, at every screen size, byte for byte (Tasks 1 and 5).
- **Each overlay's lists:** through the existing tests, which keep their expected values.

What that leaves out: settings and hovers no layout state or test reaches.
