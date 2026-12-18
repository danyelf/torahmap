# Lines for the EU AI Act's "What points here"

**Status: proposed.**

## The problem

"What points here" on the EU AI Act paints the article pointed at white, what it cites green and
what cites it magenta (`apps/euaiact/src/overlays/references.ts`). It says nothing about which
paragraph cites which. On the Tanakh, Echoes and the commentators' References already draw a
curved line from a focused verse to each verse it is joined to (#728, `packages/engine/src/pointers.ts`).
The issue asks for the same lines here.

## The design

While an article or annex is focused (the one under the pointer, or else the one typed in the
box, as the colors already decide), a line grows from it to each unit it cites and from it to each
unit that cites it.

- **One line per reference**, from the square that cites to the square cited, so a reader sees
  which paragraph of the article does the citing. References inside the focused article draw no
  line, as they get no color today.
- **Where a line ends.** A reference names a square ("6(2)", "5(1)(h)") or a whole article or
  annex ("6", "Annex III"): 90 of the 603 units named are whole ones. A whole one's line ends at
  its first square, where its number is written.
- **Color: the far end's.** Green to what it cites, magenta to what cites it, the legend's colors.
  The color tells the direction, so no fade is needed to tell them apart (the commentator lines
  needed one because they are all one color).
- **Bowed** as in #728: to the left going from the citing square to the cited one, so a pair
  draws the same curve whichever end is focused.
- **No line at rest.** Lines show only while grown, as the commentator lines do (a pointer with
  no `length`). The typed article's lines are grown whenever nothing is hovered, so the default
  view, Article 6, shows its lines.
- Nothing else dims: the picture already turns every square the article does not touch to
  `QUIET`.

It is `pointersFor` and `grownPointersFor` on the Act's references overlay, about 50 lines; the
engine and the shell need no change. A throwaway build drew the pictures below.

Article 6, the default (11 references out, 17 in):

![Article 6](images/act-reference-lines/article-6.png)

Article 2, the article that cites most (39 out):

![Article 2](images/act-reference-lines/article-2.png)

Annex III, the most cited (37 in, every one to the whole annex, so they meet at its first square):

![Annex III](images/act-reference-lines/annex-iii.png)

Article 6 on a phone:

![Article 6, phone](images/act-reference-lines/article-6-phone.png)

## Approaches considered

1. **A line per reference, from the citing square to the cited one (proposed).** Shows which
   paragraph cites; the busiest article draws 43 lines, and they read in the pictures above.
2. **A line per pair of articles,** from first square to first square. At most a few dozen
   lines, but it loses which paragraph cites, which the colors already half say.
3. **Short pointers at rest on every cited square,** as Echoes draws. On the Act every unit that
   cites would carry them, crowding the small map, and the colors already mark them.

## Open questions (on the board)

1. A whole article's or annex's end: its first square (proposed), or the middle of its squares.
2. The busiest fans (Article 2, Annex III): all lines solid (proposed), or fading toward the
   focused article as the commentator lines do.
3. References inside the focused article: no lines (proposed), or lines too.

## Left to the builder

- A unit test that a focused article grows a line to each unit it cites and from each unit that
  cites it, none inside itself, and that a whole article's line ends at its first square.
- A layout state that shows the lines (the existing `act-references` does), and the shots.
- Look at the moiré zooms (0.25, 0.22) on density 1.5 and 2: the lines are drawn over the squares,
  which do not change.
