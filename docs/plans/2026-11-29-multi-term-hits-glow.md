# Hits matched by several terms glow too

**Issue:** #403
**Date:** 2026-11-29
**Status:** Proposed; waiting on Danyel's pick. Recommendation: B.

## The problem

Zoomed out, a search hit too small to draw cleanly is a glowing dot (`STANDOUT_GLOW`). A verse
matched by two or more terms is drawn as a square split between their colors, and grows 0.75 world
units on every side (`MULTICOLOR_GROWTH`) so it stands out. The vertex shader in
`packages/engine/src/webgl.ts` decides "dot or square" from the size _after_ that growth. A verse
square is 4 world units, so a single-term hit stays a dot up to zoom 1.0, but a two-term hit
(5.5 units) turns into a square at zoom 0.73. Between those zooms the two-term hits are crisp split
squares among glowing dots. Screens of every density switch at the same zooms: both the square and
the dot size are measured in CSS pixels.

## Approaches

Pictures from `/?search=משה,אהרן` in Exodus, desktop at density 2. Pink is משה, green אהרן.

![Zoom 0.9](images/2026-11-29-multi-term-glow/zoom-0.9.png)

![Zoom 0.98, just before single-term hits turn into squares](images/2026-11-29-multi-term-glow/zoom-0.98.png)

- **A. Decide by the size before growth** (what the issue suggests). One condition changes. Every
  hit becomes a square at the same zoom, 1.0. But in the dot, a two-term hit is the same size as any
  other hit, and its split shows as a thin sliver, so at 0.9 it is hard to tell from an
  אהרן-only hit. At zoom 1.0 it then jumps from a 4 px dot to a 5.5 px square.
- **B. Decide by the size before growth, and make the dot no smaller than the grown square.** The
  shader already keeps a dot's core no smaller than the square itself; B counts the growth in that
  too. Two-term hits stay bigger than the rest as dots, the split reads, and at zoom 1.0 the dot
  is already the size of the square that replaces it, so nothing jumps. Two lines. Below about zoom
  0.5 the grown square is smaller than the dot's smallest core, so the far-out map is unchanged.
- **C. Leave it.** It was accepted for #397; the split squares do say "more than one term" clearly.
  Close the issue.

**Recommendation: B.** It is as small as A, keeps the reason multi-term squares grow (to stand
out), and removes the jump at zoom 1.0. Its cost: two-term dots near zoom 0.9 are bigger and can
touch their neighbors where hits are dense (top of the B picture).

## Checking it

Only zooms 0.49–1.0 change (0.73–1.0 for A), so the moiré zooms in AGENTS.md (0.25 and 0.22) are
untouched; check them anyway at rest and while panning. Look at `/?search=משה,אהרן` at zoom 0.8,
0.9 and 1.0 on desktop and the layout suite's phone size, and at a search with three terms, whose
squares grow the same 0.75 units (growth does not depend on the count).
