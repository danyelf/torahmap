# Search dots on a phone, zoomed far out

**Issue:** #419
**Date:** 2026-11-29
**Status:** Proposed. Recommends a smaller glow only (option B), waiting on Danyel.

## The problem

Zoomed far out, a search hit or a rare trope mark too small to see is drawn as a dot: a solid core
in a soft glow (`STANDOUT_GLOW` in `packages/engine/src/constants.ts`). Danyel finds these "a
little big on phone": close hits blur into blotches.

## What the screenshots show

At the same zoom, the phone and the desktop look the same. Both the map and the dots are measured
in CSS pixels, so at zoom 0.1 the map is about 340 CSS pixels wide and each glow is 7.6 across on
either screen. The difference is the zoom each screen is used at. To show the whole map, a phone
(390 CSS pixels wide) needs about zoom 0.1. A desktop, with about 1100 pixels beside its panel,
shows the whole map near zoom 0.3, three times closer, where the dots have more room between them. So a phone reader spends most of their time at the zoom where the dots crowd
together, and a desktop reader rarely gets there.

Two things the dot size cannot fix: Genesis 12–25 has dozens of hits for אברהם in a row, so it is
one patch whatever the size. And `STANDOUT_MIN_PX` (4) is also the smallest area that a tap or
hover finds (`hitDetection.ts`), so making it smaller makes a lone hit harder to tap.

## Approaches

Measured on the iPhone 13 size (390×664, density 3) at zoom 0.1, אברהם and shalshelet:

- **A. Today:** core 2.7 px, glow 7.6 px across.
- **B. A smaller glow only:** core 2.7, glow 5.0. Close hits stand apart and a lone hit is as easy
  to find as today, since its core is unchanged. Nothing else changes: the tap area and the zoom
  where a square turns into a dot stay the same. One number.
- **C. Everything a quarter smaller:** smallest side 3, core 2.0, glow 5.6. The cleanest at zoom
  0.1, but a lone hit in a large book (Psalms) gets hard to find, and the tap area shrinks from 4
  to 3 px.
- **D. Dots that shrink as you zoom out:** today's size where squares first turn into dots, smaller by zoom 0.1. This goes to the cause, the zoom rather than the screen, and treats
  phone and desktop alike. It costs a change to the shader (`webgl.ts`) and a second set of
  numbers, and at zoom 0.1 it looks like C.
- **Rejected: a separate size for phones.** At the same zoom the two screens show the same
  picture, so a phone-only size would make them differ for no reason except the zoom phones tend
  to be at. D handles that zoom directly.

**Recommendation: B.** It is the smallest change, fixes the blotches in the screenshots, and keeps
lone hits findable and tappable. Try D only if B is still too big at zoom 0.1.

## Checking it

Look at אברהם and a rare trope mark at zoom 0.1 on a real phone, and on the layout suite's phone
size, at rest and while panning (moiré, per AGENTS.md); and at zoom 0.25 and 0.22 at densities 1.5
and 2 on the desktop.
