# Siddur: the least bend of a hop is a distance on the map

**Status: proposed, waiting for Danyel's approval.**

## The problem

On the siddur page each hop bends to its left by a tenth of its length, and by at least 16 pixels
on screen, so that a hop to the next verse still loops out and back. Danyel did not ask for screen
pixels. They make the loops change shape against the map at every zoom, and the page has to solve
the whole curve again as the zoom moves.

## The design

The least bend becomes **30 map units**, about five verses' width (a verse is 6). The loops then
scale with the map like everything else on it.

- `spline.ts`: `LEAST_BOW = 30`, in map units. `middleOf` and `smoothHops` no longer take a zoom.
- `main.ts`: the hops are solved, uploaded and measured for the pace once, when the page loads.
  `shapeHops`, `shaped` and `RESOLVE_ZOOM` go. The pace of a run no longer depends on the zoom.
- `follow.ts`: the camera keeps the places plus `LEAST_BOW` map units around them on screen. That
  already covers the current verse's double size, so `LARGE_REACH` and `CLEAR_PX` go. Zoomed in,
  the camera therefore pulls out a little further than now to keep the loops in view.
- Tests: those that pin the least bend on screen at several zooms go; the least bend is checked in
  map units. The layout tests' room around a place is worked out in map units.
- `2026-12-19-siddur-design.md`: its passages on 16 pixels and on solving again are corrected.

References already measures its own least bend in map units (`LEAST_BOW` in
`apps/tanakh/src/overlays/references.ts`). The two stay separate, being different looks.

## What changes on screen

Numbers 28:3–8, just after the last verse of the run, for four choices:

![The run at three zooms](images/siddur-least-bend/numbers-three-zooms.png)

- **Whole map on a desktop:** 12 pixels instead of 16. The loops still read.
- **Whole map on a phone held sideways:** 4 pixels instead of 16. The loops merge into a thick knot
  by the current verse. This is the one real loss: no map distance keeps them apart there without
  being far too tall closer in (16 pixels there is 113 map units).
- **Closer in:** the loops are taller than now, clear of the current verse's large square instead of
  hiding under it.
- **Hodu** looks nearly the same in every choice on a desktop. On a phone its long hops bend less
  widely than now.

## Approaches

1. **A distance on the map** (recommended). Least code, one solve. 20 units is neater close in but
   only 8 pixels on a desktop's whole map; 40 matches today there but reaches four or five rows of verses
   down close in; 30 is between them.
2. **Screen pixels, solved only near the trail.** Keeps today's look and caps the cost, but adds
   code, and the loops still change with the zoom.
3. **Solved at a few fixed zooms.** The loops jump in size at each switch.
4. **A mix: map distance, but never under 16 pixels.** Keeps the loops on a phone's whole map, and
   keeps every piece of code this design removes.

## Not changed

A long hop's bend, the trail, the time per hop, and the engine.
