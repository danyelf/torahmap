# Testing the order in which a link is restored

**Issue:** #201
**Date:** 2026-12-01
**Status:** Design, awaiting review.

## Problem

Opening a link, or going Back or Forward, replaces the whole view in one pass: `applyViewState`
inside `main()` in `packages/shell/src/main.ts`. Its steps must run in order, and because it is a
closure over `main()`'s state, only the browser tests check that order.

The issue was written when more of the order lived here. Two of the bugs it names have since moved
into pieces that are already tested on their own:

- Controls drawn before the link's settings arrived (#76, #122) is now handled inside `setTools`,
  and `test/view-state-restore.test.ts` checks the controls a link leaves.
- A verse centred before the zoom changed, which painted nothing (#169), is now handled inside
  `cameraForView`, which has its own test.

What is left in `applyViewState` is the order of the larger steps:

1. For a link that opens Explore: fold the story and hand the map to the reader, choosing whether
   the search or the overlay panel opens.
2. Pin the linked verse, or nothing (a link with no verse clears the pin).
3. Move the camera, at the link's zoom, onto that verse.
4. Set the tools (overlay and search) from the link, which repaints the map and the popup.
5. With no verse, show the popup for nothing pinned.
6. For a link that opens a story: open it at its stop, which takes the map back.

Each step relies on the ones before it. Setting the tools paints the map only while the reader
holds it (step 1), and redraws the popup from the pin (step 2) at the camera's final place
(step 3). Opening the story must come last, or the link's tools would overwrite the stop's.

## Approaches

**A. Pass the steps in (recommended).** Move `applyViewState` to `viewState.ts`, beside
`resolveViewState`, taking the view and an object of the steps it needs: `foldStory(open)`,
`find(id)`, `pin(item)`, `moveCamera(camera, item)`, `setTools(view)`, `showPin()`,
`openStory(story, stop)`. `main.ts` builds that object from the closures it already has, the way it
already hands callbacks to `createViewFiles`. The decisions (which panel opens, whether to show the
empty popup, whether to open a story) move with it; what each step does stays in `main.ts`.

**B. Return the steps as a list.** A pure function turns a view into a list such as
`[{ step: 'fold', open: 'search' }, { step: 'pin', id }, …]`, and `main.ts` runs it through a
`switch`. The test checks the list. It tests the same thing as A, but adds a second place that
names every step (the `switch`), which must change with the list.

**C. Leave it in `main()`.** The browser tests keep covering it. This is what the issue asks to
change.

## Design (approach A)

- `applyViewState<I>(next: ViewState, steps: RestoreSteps<I>): void` in `viewState.ts`.
- `restoreFromUrl` in `main.ts` keeps what it does around the call (`applyingExternalState`,
  `markViewSettled`, `showTitle`) and passes the steps. `frontTool`'s update stays inside
  `foldStory`, since it is about the frame `main.ts` holds.
- Tests in `test/view-state-restore.test.ts`, with steps that record what was called and with what.
  One test for each kind of link:
  - a view link from the story: fold, pin, camera, tools, in that order;
  - a view link while already exploring (Back or Forward): the same, and the story is still folded
    the same way, as today;
  - a link with a search opens the search panel, one without opens the overlay panel;
  - a link with no verse clears the pin and shows the empty popup after the tools are set;
  - a stop link: pin, camera, tools, then the story opens at its stop, last.

## Questions for Danyel

1. Approach: A (steps passed in), B (a list of steps) or C (leave it)? I recommend A.
2. Should the tests check the order of calls, as above, or should the fake steps share a little
   state so each one checks what it needs (for example, "the reader holds the map when the tools
   are set")? I recommend the order of calls: it is shorter, and the second way re-states in the
   test what `main.ts`'s steps do.

## Left to the builder

Names of the steps object and its members; whether `find` is a step or `next.square` is resolved
before the call.
