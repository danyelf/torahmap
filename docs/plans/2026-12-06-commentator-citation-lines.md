# Lines between a verse a commentator cites and the verse he comments on (#692)

Status: proposed, revised 2026-12-07 with Danyel's answer (B, lines colored by where they land, with an arc). Replaces the comment reader proposed on 2026-12-04.

## What Danyel asked for

From the board, 2026-12-06: Echoes-style lines, and click to travel. Hovering a verse a
commentator cites draws a line to the verse he was commenting on; hovering a verse he comments on
draws lines to the verses he cites there. No comment text for now: fetching or building it in is
too much data for what it buys today.

His example paired II Chronicles 32:31 with Exodus 2:2, but the data doesn't link those two.
II Chronicles 32:31 is cited in Ramban's comment on Deuteronomy 13:2 and Ibn Ezra's on Isaiah
11:10. Exodus 2:2 is cited in Ibn Ezra's comments on Deuteronomy 1:37 and Genesis 9:20, and his own
comment on Exodus 2:2 cites 43 verses. Both are still good test cases.

## This is close to what #703 built

#703 (closed; the work is on branch `issue-692-lines`) built exactly that: both directions, a line
from the focused verse to each verse in either list, a list in the panel whose verse names travel,
no lines at rest. Danyel turned it down for three reasons:

1. Too many lines into and out of a verse (43 from Exodus 2:2).
2. You can't tell which lines go in and which go out.
3. It doesn't tell the story of how Ibn Ezra uses a verse.

Leaving the text out means point 3 stays open on purpose. Points 1 and 2 still apply, so the
choice is what to change from #703.

How often each happens, measured on #703's data:

- **Both directions on one verse** (point 2) is common. Of the verses Ibn Ezra comments on and
  cites in those comments, 1,858 of 3,280 are also cited from somewhere else, so they would show
  lines both ways. Rashi: 2,632 of 5,733. Ramban: 961 of 1,565.
- **Many lines** (point 1) is rare. A verse a commentator comments on cites a median of 1 to 5
  verses, depending on the commentator; the 99th percentile is 10 to 33, and the most is 120
  (Ibn Ezra). Exodus 2:2 is in the top 1%.

![Exodus 2:2 on Ibn Ezra's layer as #703 built it: 43 lines, the list scrolls](https://github.com/danyelf/torahmap/blob/47fe3b32757273f75cd2d45af2a13a36e274e6ca/explore-commentator-cites-here-pinned--desktop.png?raw=true)
*Exodus 2:2 as #703 built it: every line looks the same, whichever way it goes.*

![I Samuel 1:20 on Ibn Ezra's layer as #703 built it: lines to Exodus 2:2 and 18:3](https://github.com/danyelf/torahmap/blob/47fe3b32757273f75cd2d45af2a13a36e274e6ca/explore-commentator-sources-pinned--desktop.png?raw=true)
*I Samuel 1:20 as #703 built it: the common case, two lines.*

## Approaches

**A. #703 as built.** Rebase `issue-692-lines` and ship it. Leaves points 1 and 2 as they were.

**B. #703 with the two directions told apart (chosen, 2026-12-07).** The same lines and lists,
with each line in the color of the verse it lands on. Each commentator's layer already paints the
verses he comments on in one color and the verses he cites in another (Ibn Ezra: blue and lime,
`COMMENTATOR_COLORS` in `apps/tanakh/src/overlays/references.ts`). A line from the hovered verse
to a verse he cites is drawn in the cited color; a line to a verse he comments on, in the
commented color. So a line matches the square at its far end, and the colors need no new legend.
Each panel list is headed by a swatch of the same color. #703 drew every line in the cited color.

A pair is drawn as two half lines, one grown from each end, meeting in the middle. Each half takes
the color of the verse it grows toward, so a pinned pair reads as two colors meeting.

**The arc.** Each line bows gently to one side instead of running straight. Two things decide how:

- Both halves of a pair must follow the same curve, or they miss each other in the middle. So
  the side it bows to is fixed by the pair (say, to the left going from the commented verse to
  the cited one), not by which end it grows from.
- Fixing it that way also means the bow shows the direction: going from a commented verse to a
  cited one, the line always bows left. That is a second cue beside color; readers may not notice
  it, but it costs nothing more.

The bow is a fixed share of the line's length (about a tenth), so a long line bows more in map
units but looks the same shape. `pointers.ts` draws each line as one straight quad (a rectangle
of two triangles) today; an arc needs it drawn as a short strip along the curve. Echoes uses the
same pointers, so Echoes lines stay straight unless Danyel wants them bowed too: a pair in
Echoes has no direction, so the arc there would only be looks.

**C. B, with fewer lines on a crowded verse.** "One line at a time" meant: on a verse whose
comment cites more than about 10 verses (the busiest tenth), hovering or pinning draws no lines.
The panel list still shows all of them, and a line appears only for the row the mouse is over.
Exodus 2:2 would show its 43 names in the panel and one line at a time instead of 43 at once.
Not chosen so far; it costs a second behaviour readers meet only on the busiest verses.

## Kept from #703

- Hover and pin both draw the lines, through the pointers Echoes uses. No lines at rest: a pointer
  of length 0 shows only while grown.
- The verse names in the panel lists travel there and pin it; beside each is a link to the comment
  on Sefaria. That link is all the text there is.
- The data: `process_sefaria_links.py` keeps each citing comment's reference in `counts.json`
  (`citedBy[name].from`), 467 KB to 660 KB compressed.
- The five commentators only; Quoting Commentary as a whole stays as it is.
- Pairs in the same chapter get no line, as in Echoes.

## Questions for Danyel

1. Is "color each line by the color of the verse it lands on" what you meant?
2. Echoes lines: stay straight, or bow too?
3. Exodus 2:2 and the busiest tenth: every line, or one line at a time (C)?
