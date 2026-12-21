# Dim the other squares while a verse's commentator lines are grown

**Status: approved and built.**

## The problem

In References with a commentator chosen, a hovered or pinned verse grows lines to the verses the
commentator links it with, in the commentator's "cites" color. Nothing else on the map changes, so
the lines cross a field of squares in the same two colors (where the commentator comments, and the
cited scale) and read faint. Echoes had the same problem and now dims everything but the focused
verse and its echoes ([2026-12-16-dim-for-grown-pointers.md](2026-12-16-dim-for-grown-pointers.md)).

| | Now | Every other verse dimmed (proposed) |
|---|---|---|
| Ibn Ezra, Exodus 2:2 pinned: 43 verses it cites | ![now](images/dim-for-commentator-lines/now-cites-here.png) | ![dimmed](images/dim-for-commentator-lines/dimmed-cites-here.png) |
| Ibn Ezra, I Samuel 1:20 pinned: cited on two verses | ![now](images/dim-for-commentator-lines/now-sources.png) | ![dimmed](images/dim-for-commentator-lines/dimmed-sources.png) |

The right-hand pictures come from a throwaway spike of the design below. Each line's far end
stays lit, so the verses it reaches show as points of color at the ends of the lines.

## The design

While a verse's commentator lines are grown, every verse that is neither it nor a verse one of its
lines reaches keeps 45% of its brightness. The focused verse and the verses at the far ends are
unchanged. Categories that are not a commentator grow no lines and never dim.

The focused verse is the one `focusedCitations` already picks (the hovered verse if it has
citations, else the pinned one), so the dimming moves exactly when the lines do. References'
`pictureFor` reads `focus`, and it declares `hoverChangesPicture` and `pinChangesPicture`, true when
the focused verse changes, so the change goes through the map's picture cross-fade as Echoes' does.

A verse at a far end whose square is split between "comments" and "cites" keeps bright only the
half for why it is there: a verse the focused comment cites keeps its "cites" half, a comment
citing the focused verse its "comments" half.

The 45% is the value Echoes uses. The two dim for the same reason, so they read one constant,
`UNFOCUSED_BRIGHTNESS` in `apps/tanakh/src/overlays/unfocused.ts`.

## The lines

One rule for every directed line, on both maps (Danyel on #765, 2026-12-19), shared with the EU AI
Act's lines ([2026-12-18-act-reference-lines.md](2026-12-18-act-reference-lines.md)):

- **Tail to head.** A line grows from the comment, where it is wide, to the verse it cites, where
  it ends in an arrowhead, whichever end is focused. Growth and arrowhead say the direction twice.
- **The focused verse's color.** A line in from a comment citing the focused verse is the commentator's
  "cites" color, a line out to a verse its comment cites is the "comments" color, so at a split
  square each line leaves from the half for why it is there (Danyel on #773, 2026-12-21).
- **A line to the verse next door loops.** With the usual slight bow it would hide on the two
  squares, so every line bows at least far enough to reach the gap between rows (`LEAST_BOW`).
- **Stubs at both ends.** At rest, a comment shows a stub toward each verse it cites, in the
  "comments" color, and a cited verse a stub toward each comment citing it, in the "cites" color,
  so how each commentator works shows on the whole map, as Echoes' fans do. A verse with many
  stubs draws them shorter, by the rule Echoes uses (`apps/tanakh/src/overlays/stubs.ts`).
- **While a verse's lines are grown,** the stubs of the verses at their far ends stay at full
  brightness and every other stub dims to 15% (`brightPointersFor`). At Echoes' 50%, the
  overlapping fans read as bright as the lit ones; at 5% they vanish.

## Approaches considered

1. **In References' picture (proposed).** Mirrors Echoes: a few lines in one overlay, using
   hover and pin handling that already exist.
2. **In the shell, for any overlay with grown lines.** Rejected on #729 and still rejected: the shell
   sees a grown line only as an index into a list of points, not as the verses it joins, and
   Echoes would dim twice unless its own out-of-focus tint moved into the shell too. With two
   overlays doing it, the dim factor is shared (above), which is the part that must change together.

## Left to the builder

- Unit tests in `apps/tanakh/test/unit/overlays/` that, with a verse focused under a commentator, a
  verse it is not linked to is darker than unfocused, and the focused verse and its line ends are
  not; that a non-commentator category is unchanged by focus; and that `hoverChangesPicture` is
  true only when the focused verse changes.
- Status line of `2026-12-16-dim-for-grown-pointers.md`: drop "Cross-references keeps its undimmed
  commentator lines for now".
- Look at zoom 0.25 and 0.22 (moiré), and with a search on, where search's own 45% non-match dim
  compounds with this one (as it already does in Echoes).
- Shots: `explore-commentator-cites-here-pinned`, `explore-commentator-sources-pinned`.
