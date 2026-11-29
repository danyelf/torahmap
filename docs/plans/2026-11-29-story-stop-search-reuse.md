# A story stop reuses the search its picture already ran

Status: design, on hold: the measured cost is too small to matter. Issue #200.

## The problem

Each time the story stop nearest the reader changes, `syncStoryStopStateUnguarded`
(`packages/shell/src/main.ts`) copies that stop's tools into the explore state with
`setTools(fromLink(stop, tools, textTools), 'outside')`. `fromLink` builds a new search settings
value every time. The search tool caches each search by the identity of its settings value
(`searches` in `packages/search/src/termSearch.ts`), so a new value always misses the cache. When
`setTools` then redraws the hidden search panel, the panel runs the whole search over the corpus
again to fill a results list nobody can see. Scrolling back and forth across the middle point
between two stops repeats this every time the nearer stop flips.

Nothing the reader sees is wrong; it only costs time while scrolling. The issue is older than the
current code: it was written against an earlier `SearchSettings` restore, but the cause is the
same.

## What already exists

The story's own picture does not have this problem. `createStoryTools`
(`packages/shell/src/scrollytelling/overlayBlender.ts`) gives each stop one `ToolState` value
through `toolsOf(stop)`, shared by every stop that names the same tools, and the stop's picture is
drawn from that value. So by the time the reader reaches a stop with a search, the map has already
run that search, with that settings value, and the search tool has it cached.

## Approaches

1. **Take the stop's tools from `storyTools.toolsOf(stop)`** (recommended). The explore state takes
   the stop's search value and its overlay's settings value from the one the picture used, and
   keeps the settings of every other overlay from what it held before, as `fromLink` does now. The
   hidden panel then asks for a search the map already ran and gets it from the cache. Going from
   stop A to B and back to A costs nothing, and two neighbouring stops with the same search no
   longer even redraw the panel, since `toolsChange` sees the same value. One place says what a
   stop's tools are, instead of two.
2. **Skip the restore when the stop's parameters equal the last ones restored** (the issue's
   proposal). This helps only when two neighbouring stops name the same search. Scrolling between
   stop A with a search and stop B without one still builds a new value each time A comes back and
   searches again, and that back-and-forth is the case the issue describes. It also needs a
   remembered "last restored" value beside `lastSyncedStopId`.
3. **Cache `settingsFromLink` by its parameters.** It would fix links as well as stops, but links
   are opened once, so there is nothing to gain there, and it would be a second cache of stop
   settings beside `toolsOf`.

## Design

- A function in `packages/shell/src/tools.ts` lays one `ToolState` over another: the active overlay,
  its settings and the search come from the stop's value, and the other overlays' settings come
  from the base. `fromLink` keeps doing what it does for links.
- `syncStoryStopStateUnguarded` calls `setTools(<that function>(storyTools.toolsOf(stop), tools),
  'outside')` instead of `fromLink(stop, tools, textTools)`.
- A unit test in `tools.test.ts` (or beside the new function) checks that laying a stop's value
  over the explore state keeps the stop's search value itself, not a copy, and keeps the other
  overlays' settings.

Non-goals: no change to what the panel shows, to when telemetry fires, or to links.

## What it costs (measured)

Headless Chromium on an Apple M4 Pro, against the built site. I put timers around the search and
around the stop's `setTools` call by hand (not committed), then scrolled the tour back and forth
between two stops six times.

- The repeat search is real: each return to a stop with a search ran it again.
- Each repeated search took 0.1 to 2.5 ms (for `name_in_list_worldwide_three_names`, four names
  over the whole Tanakh) and under 0.2 ms for one name (`abraham_zoom` and `abraham_call`).
- A whole stop change, panel redraw included, took 1 to 23 ms either way. Changing between two
  commentary stops, with no search at all, took up to 17.5 ms too, so the search is a small part
  of it.
- It runs once each time the nearer stop changes, not on every frame of the scroll.

So on a fast machine the saving is a millisecond or two per stop change, below anything a reader
could notice. A slow phone could be several times slower; I did not measure one.

## Open questions for Danyel

- Reusing the stop's settings value means the explore state and the story picture hold the same
  frozen value. Values are never edited in place (`ToolState` is frozen and the search's helpers
  return new lists), so I see no risk; say if you know of one.

## Left to the builder

- The function's name, and whether it lives in `tools.ts` or `overlayBlender.ts`.
- How to measure the saving: time the stop flip in a headless browser before and after, on a story
  with a search stop next to one without.
