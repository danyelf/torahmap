# Lines between a verse a commentator cites and the verse he comments on (#692)

Status: approved 2026-12-07 and built; changed on Danyel's second look (below). With the approval Danyel changed two things: every line is in the color of a cited verse, and only the lines a busy comment pulls in fade.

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

**B. #703 with the two directions told apart (chosen, 2026-12-07; its coloring changed on approval, see below).** The same lines and lists,
with each line in the color of the verse it lands on. Each commentator's layer already paints the
verses he comments on in one color and the verses he cites in another (Ibn Ezra: blue and lime,
`COMMENTATOR_COLORS` in `apps/tanakh/src/overlays/references.ts`). A line from the hovered verse
to a verse he cites is drawn in the cited color; a line to a verse he comments on, in the
commented color. So a line matches the square at its far end, and the colors need no new legend.
Each panel list is headed by a swatch of the same color. #703 drew every line in the cited color.

Each line runs whole between the hovered verse and the far one (Danyel, 2026-12-07). It grows
from the comment into the verse it cites, whichever end is hovered, since the cited verse is the
one being used (Danyel, 2026-12-18). The color says whether the line goes to a verse he cites or to a comment
citing this verse. Echoes keeps its two half lines, grown from each end, since its pairs have no
direction.

**The arc.** Each line bows gently to one side instead of running straight. Two things decide how:

- The side it bows to is fixed by the pair (to the left going from the commented verse to the
  cited one), not by which end is hovered, so a pair draws the same curve from either end.
- Fixing it that way also means the bow shows the direction: going from a commented verse to a
  cited one, the line always bows left. That is a second cue beside color; readers may not notice
  it, but it costs nothing more.

The bow is a fixed share of the line's length (about a tenth), so a long line bows more in map
units but looks the same shape. `pointers.ts` draws each line as one straight quad (a rectangle
of two triangles) today; an arc needs it drawn as a short strip along the curve. Echoes uses the
same pointers, and Echoes lines bow too (Danyel, 2026-12-07). A pair in Echoes has no direction,
so its side is set by position: to the left going from the end nearer the left of the map.

![I Samuel 1:20 on Ibn Ezra's layer: two bowed blue lines to Exodus 2:2 and 18:3](2026-12-06-commentator-citation-lines/i-samuel-1-20.png)
*I Samuel 1:20, the common case (a mockup on #703's code). It is cited in Ibn Ezra's comments on
Exodus 2:2 and 18:3, so both lines are blue, the color of a verse he comments on, the whole way.*

![Echoes on II Kings 22:1, zoomed out: the lines to its 21 parallels bow](2026-12-06-commentator-citation-lines/echoes-bowed.png)
*Echoes, bowed.*

**As approved: every line in the cited color.** Looking at I Samuel 1:20, Danyel turned the
coloring around (2026-12-07): a line takes the color of the citation, not of the comment it comes
from, since the commentator pulls the cited verse into his comment rather than going out to it. So
every line is lime on Ibn Ezra's layer, whichever end is hovered, and the lists have no swatches.
The two directions are told apart by the bow and, on a busy verse, by which lines fade.

## A busy verse

On a verse with more than 10 lines (about the busiest tenth of commented verses), each line still
runs whole, but fades out as it nears the hovered verse: solid at the far verse, gone at the busy
one (Danyel, 2026-12-07). The busy square is where the lines pile up, so that is where they
thin out. On a quiet verse the lines don't fade.

**As approved: only the lines it pulls in.** A busy verse's lines to the verses its comment cites
fade; its lines to the comments citing it (Genesis 9:20 and Deuteronomy 1:37 for Exodus 2:2) stay
solid, since there it is the verse being pulled in (Danyel, 2026-12-07). Hovering a verse cited by a
busy comment (I Samuel 1:20, cited on Exodus 2:2) draws its line solid too.

![Exodus 2:2 on Ibn Ezra's layer, pinned: 43 bowed lines, solid at the verses they reach and fading out toward Exodus 2:2](2026-12-06-commentator-citation-lines/exodus-2-2.png)
*Exodus 2:2, pinned. Lime lines to the verses he cites there, blue ones to Genesis 9:20 and
Deuteronomy 1:37, whose comments cite it. Each is solid where it lands and fades out over the 70%
of its length nearest Exodus 2:2.*

Rejected: lines that leave the busy verse and fade out before reaching the far one (Danyel: "precisely
backward"), only the nearest 10 reaching, and one line at a time for the panel row under the mouse.

## Kept from #703

- Hover and pin both draw the lines, through the pointers Echoes uses. No lines at rest: a pointer
  of length 0 shows only while grown.
- The verse names in the panel lists travel there and pin it; beside each is a link to the comment
  on Sefaria. That link is all the text there is.
- The data: `process_sefaria_links.py` keeps each citing comment's reference in `counts.json`
  (`citedBy[name].from`), 467 KB to 660 KB compressed.
- The five commentators only; Quoting Commentary as a whole stays as it is.
- Pairs in the same chapter get no line, as in Echoes. Changed on the second look, below.

## Second look (2026-12-07)

On the built version Danyel asked for three things:

1. **The hover line.** "Ibn Ezra comments on this verse", and when his comment there cites others,
   "and cites 43 other verses in support". "Cites this on …" stays as it was.
2. **How much he uses a verse he cites.** The cited color runs from dim, for a verse cited in one
   comment, to full, for his most cited verse (22 comments for Ibn Ezra), on a log scale. Most cited
   verses are cited once (3,783 of 6,191 for Ibn Ezra), so most sit at the dim end. Size was the
   other idea, but every square keeps its size so the map keeps its shape.
3. **Numbers 7:87 and 7:88 looked alike but are not.** Both are lime; 7:87 drew lines (to Exodus
   12:5 and Leviticus 23:12) and 7:88 drew none, since its one citing comment, on 7:53, is in the
   same chapter. Now that lines bow, a line within a chapter leaves its row, so those pairs get a
   line too.
