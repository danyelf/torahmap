# Rabbis: a rabbi named in only a few passages is easy to miss zoomed out

**Issue:** #478
**Date:** 2026-12-04
**Status:** Proposed. Recommending B, a ring around each passage of a rabbi named in 10 or fewer.

## The problem

Pick Avtalyon (2 passages) and zoom out to the whole Talmud: each of his passages is one small
lavender dot among about 80,000 squares. Below, at zoom 0.1 on a desktop, the Yoma one is just
right of the middle of the Moed row; it takes a hunt to find it.

![The whole Talmud with Avtalyon picked, zoom 0.1](images/2026-12-04-rabbis-few-passages/today-whole.png)

The overlay already marks every lit passage as a standout (`standoutsFor` in
`apps/talmud/src/overlays/rabbis.ts`). Zoomed out, a standout is drawn as a dot: a 2.7 px core in a
glow 5 px across (`STANDOUT_GLOW` in `packages/engine/src/constants.ts`). A dot that size is easy to
miss on its own.

How many rabbis this affects, counting passages that name him for sure: 13 of the 207 have 1 or 2,
21 have 5 or fewer, 44 have 10 or fewer, 72 have 20 or fewer.

## What the issue's ideas would do

- **The halo (`overlayHalo`) does nothing at this zoom.** The engine draws a halo only once a
  square is at least `STANDOUT_MIN_PX` (4 px) across (`webgl.ts`, the `v_glow == 0.0` test). Zoomed
  out, the square is a dot, and a dot ignores its halo. The trope overlay also leaves halos off its
  rare marks on purpose, so the halo means "a lot here", not "few here".
- **A bigger minimum size for every standout** would also change search and trope, and #419 just
  made those dots smaller because close hits blurred together on a phone.
- **A pointer from the legend row** to each passage needs lines that cross the map from a corner,
  and on a phone the legend sits in the closed panel. Much more work than the other two.

## Approaches

Mockups, drawn over the screenshot above (doubled in size), on Avtalyon's Yoma passage:

![Today, A: a bigger dot, B: a ring around it](images/2026-12-04-rabbis-few-passages/options.png)

- **A. A bigger dot.** For a rabbi with few passages, the dot's core and glow grow (here about
  twice as large). It reads as more weight, as if the passage mattered more, and two passages close
  together merge into one blob.
- **B. A ring around it (recommended).** For a rabbi with few passages, each dot gets a thin ring
  of his color, about 20 px across, with the map showing through. A ring is how a map says "here";
  it doesn't cover the squares around the passage, and the dot inside stays the size of every other
  dot, so nothing suggests the passage is bigger.
- **C. Leave the map alone.** The panel already lists his passages and a click on one travels
  there. But with the panel closed, nothing on the map says where to look.

Both A and B show only while the passage is a dot. Zoomed in far enough to see the square itself,
it is drawn as today.

## Design (B)

- **Which rabbis.** Those with 10 or fewer passages, counting each picked rabbi on his own: with
  Rabbi Yochanan (about 3,800) and Avtalyon picked together, only Avtalyon's passages get rings. 10 is my
  pick; it covers 44 rabbis, whose dots don't crowd at whole-Talmud zoom.
- **Color.** The rabbi's color. A passage that also names a more often named pick keeps its split dot
  inside the ring.
- **Engine.** A new per-square flag in the picture, beside `standout` and `halo`, set through a new
  optional overlay hook alongside `standoutsFor` and `halosFor` (`packages/shell/src/overlays/types.ts`,
  `combineLayers` in `itemColoring.ts`). The vertex shader makes the dot's quad large enough for the
  ring; the fragment shader draws it. It goes through the picture cross-fade like everything else,
  so picking or unpicking a rabbi fades the ring in and out.
- **Hover.** The ring is not a hit target; hover and tap still find the dot as today.
- **Only the rabbis overlay** sets the flag for now. Search or rare trope marks could use it later
  by setting it too.
- **Moiré.** A ring is drawn at screen size, not on the square grid. Still to check at zoom 0.25 and
  0.22 on density 1.5 and 2.

## Open questions

1. Which mark: A, **B**, C, or a pointer from the legend.
2. Which rabbis get it: **10 or fewer passages**, 5 or fewer, or every pick.
3. Only the rabbis overlay, or also search and the trope overlay's rare marks.
