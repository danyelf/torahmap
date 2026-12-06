# Lines between a verse a commentator cites and the verse he comments on (#692)

Status: proposed, 2026-12-06. Replaces the comment reader proposed on 2026-12-04.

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

**A. #703 as built.** Rebase `issue-692-lines` and ship it. Cheapest. Leaves points 1 and 2 as
they were.

**B. #703 with the two directions told apart (recommended).** The same lines and lists, with
"cites here" and "cited from" in two colors: each line in its direction's color, and each panel
list headed by a swatch of the same color. Pairs are symmetric in Echoes, so it has one color;
here the direction is the point of the line. The two colors come from the engine's existing
palette and must stay readable over the commentator layer's greens (builder's call, checked by
eye). This answers point 2 and changes nothing in the data.

**C. B, with fewer lines on a crowded verse.** On top of B, a verse whose comment cites more than
some number of verses (10, about the 90th percentile) draws no lines at rest and draws one line
while the pointer is on a row of its list. Answers point 1 for the top few percent; costs a second
behaviour that readers meet only on the busiest verses.

Recommended: B. Point 2 hits about half the commented verses; point 1 hits a few percent, and
Echoes also draws every line on its busiest verses.

## Kept from #703

- Hover and pin both draw the lines, through the pointers Echoes uses. No lines at rest: a pointer
  of length 0 shows only while grown (the one change in `packages/engine/src/pointers.ts`).
- The verse names in the panel lists travel there and pin it; beside each is a link to the comment
  on Sefaria. That link is all the text there is.
- The data: `process_sefaria_links.py` keeps each citing comment's reference in `counts.json`
  (`citedBy[name].from`), 467 KB to 660 KB compressed. The comment reader's separate per-part file
  is not needed.
- The five commentators only; Quoting Commentary as a whole stays as it is.
- Pairs in the same chapter get no line, as in Echoes.

## Questions for Danyel

1. A (#703 as built), B (two colors for the two directions) or C (B, and fewer lines on crowded
   verses)?
