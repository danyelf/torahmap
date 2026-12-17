# Dim the other squares while a verse's pointers are grown

**Status: approved and built. Cross-references keeps its undimmed commentator lines for now.**

## The problem

With Echoes on, a hovered or pinned verse grows lines to its echoes, each in its echo's color. In
the Echoes story's Psalms 14 and 53 stop the lines read faint.

Echoes already dims part of the map when a verse is focused: every *colored* verse that is not one
of its echoes goes 60% of the way to a dark blue-gray (`outOfFocus` in
`apps/tanakh/src/overlays/echoes.ts`). The verses with *no* echo keep their plain gray at 60% of
its brightness, focused or not. Most of Psalms has no echo, so the lines cross a field of
undimmed mid-gray squares, plus the dimmed pink of other same-book echoes.

| Now | Only the plain verses dim | Every other verse dims (proposed) |
|---|---|---|
| ![now](images/dim-for-grown-pointers/now.png) | ![plain verses dimmed](images/dim-for-grown-pointers/plain-only.png) | ![all others dimmed](images/dim-for-grown-pointers/all-others.png) |

The right-hand picture reads best: the pink lines stand clear of everything but their own ends.

## The design

While a verse is focused in Echoes, every verse that is neither it nor one of its echoes keeps
45% of its brightness, on top of the out-of-focus tint the colored ones already get. The focused
verse and its echoes are unchanged.

This lives in Echoes' `pictureFor`, which already redraws when the hover or pin moves
(`hoverChangesPicture: echoesDiffer`), so the change goes through the map's picture cross-fade
with no new mechanism. It affects exploring as well as stories, as chosen on #725.

The 45% is search's non-match dim (`SEARCH_NON_MATCH_DIM`), picked by eye on the pictures above;
it is Echoes' own constant, since the two need not change together.

## Approaches considered

1. **In Echoes' picture (proposed).** A few lines in one overlay; the cross-fade, hover and pin
   handling already exist. Fixes the case that was reported.
2. **In the shell, for any overlay whose lines are grown.** The commentator lines in References
   (`grownPointersFor` in `apps/tanakh/src/overlays/references.ts`) dim nothing today, so this
   would fix both at once. But the shell does not know which verses a line reaches (a grown
   pointer is an index into a list of map points), References' picture would have to start
   changing on hover, and Echoes would dim twice unless its own out-of-focus rule moved into the
   shell. Several times the change, for a case nobody has reported.
3. **A thin dark edge on the grown line**, or both. Rejected on #725.

## Left to the builder

- A unit test in `apps/tanakh/test/unit/overlays/echoes.test.ts` that a verse that is neither
  focused nor an echo is darker focused than unfocused, and that the echoes are not.
- Look at zoom 0.25 and 0.22 (moiré) and zoomed right out, where the echoes are kept visible by
  `standout`.
- Shots: the Echoes story stop and `explore-echoes-pinned-close`.
