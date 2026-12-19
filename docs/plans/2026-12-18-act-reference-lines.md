# Lines for the EU AI Act's "What points here"

**Status: approved and built; how a line shows its direction, and so how lines inside the article are drawn, is open.**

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
- **A busy article's lines fade toward it,** as the commentator lines do: past 10 lines (Article 6
  has 28), each line fades out over the first part of its way from the focused article.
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

## Answered

1. A whole article's or annex's line ends at its first square.
2. A busy article's lines fade toward it.
3. Lines inside the focused article: wanted. Not drawn yet: they wait on how a line shows which end cites, since green and magenta do not read as out and in.

## Not yet looked at

- The moiré zooms (0.25, 0.22) on density 1.5 and 2. The lines are drawn over the squares, which do
  not change, by the same code as the Tanakh's commentator lines.
