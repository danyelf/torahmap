# Lines for the EU AI Act's "What points here"

**Status: approved and built, with lines inside the article, arrowheads and fading as answered on the PR.**

## The problem

"What points here" on the EU AI Act paints the article pointed at white, what it cites green and
what cites it magenta (`apps/euaiact/src/overlays/references.ts`). It says nothing about which
paragraph cites which. On the Tanakh, Echoes and the commentators' References already draw a
curved line from a focused verse to each verse it is joined to (#728, `packages/engine/src/pointers.ts`).
The issue asks for the same lines here.

## The design

While an article or annex is focused (the one pinned, else the one under the pointer, else the one
in the link, as the colors already decide), lines grow between it and each unit it cites or that
cites it.

- **One line per reference to another article or annex**, from the square that cites to the
  square cited, so a reader sees which paragraph of the article does the citing.
- **A reference is** a place where one paragraph or point names another unit of the Act: 6(2)
  reads "AI systems referred to in Annex III", so 6(2) cites Annex III. The parser
  (`experiments/eu-ai-act/refs.py`) finds them in each article's text; annexes are not read, so
  they only receive references.
- **Lines inside the article** run between its rows, not its squares: if any square of the fourth
  row cites any square of the second, one white arc joins the two rows on the article's left.
- **Where a line ends.** A reference names a square ("6(2)", "5(1)(h)") or a whole article or
  annex ("6", "Annex III"): 90 of the 603 units named are whole ones. A whole one's line ends at
  its first square, where its number is written.
- **Color: the far end's.** Green to what it cites, magenta to what cites it, the legend's colors.
- **Direction.** Every line grows from tail to head: from the square that cites, where it is wide,
  to the square cited, so the growth says the direction as well as the shape. Every line ends in
  an arrowhead at the square cited, as does an arc inside the article.
- **Near the article, lines keep clear of it,** so they do not crowd there: a line into it stops
  outside the article's box, in its arrowhead, and a line out of it fades in over its first 100
  pixels. The stop is 25 screen pixels from zoom 2 in, and shrinks with the square root of the zoom
  below that, down to 5, so that zoomed out an arrowhead does not sit in the next article. A line
  whose far end is less than twice that from the article does so halfway. The arcs inside the
  article do neither. This is the rule for directed lines; undirected ones, like Echoes', may
  differ.
- **Bowed** as in #728: to the left going from the citing square to the cited one, so a pair
  draws the same curve whichever end is focused.
- **No line at rest.** Lines show only while grown, as the commentator lines do (a pointer with
  no `length`). The link's article's lines are grown whenever nothing is hovered or pinned, so a
  link to an article (`article=9`) shows its lines. With none in the link, Article 6 shows, to
  introduce the view, until the pointer first rests on a square; after that, nothing shows while
  nothing is hovered or pinned.
- Nothing else dims: the picture already turns every square the article does not touch to
  `QUIET`.

The lines themselves know nothing of the Act: `groupLines` (`packages/engine/src/groupLines.ts`)
takes the squares, a group for each (here its article or annex), references as pairs of square ids
and three colors, and gives the lines and which grow for each group. The Act's references overlay
only turns its references into square ids and names the colors. The engine's lines
(`packages/engine/src/pointers.ts`) gain an arrowhead at their end, a bow of any depth, a fade-in
and a stop short of a box; the Tanakh's lines use none of them. A throwaway build drew the pictures below, before the arrowheads and
the arcs; the PR has the current ones.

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
2. Directed lines end about 25 pixels outside the box of the article they point into, whatever
   their length; outgoing lines fade in over their first 100 pixels.
3. Lines inside the article are drawn row to row, as arcs on its left.
4. Every line carries an arrowhead at its cited end: an incoming line where it stops.
5. The panel lists what the focused article cites and what cites it, as Echoes lists a verse's
   parallels; a row goes to its square, a whole article's or annex's to its first.
6. The pinned article wins over the one under the pointer, as in Echoes, so the arrow keys move
   the lines with the pin. The pin is kept in the link as itself (`at=`), not as its article, so with nothing pinned or hovered and no article in the link nothing is marked.
7. No box to type an article in: pointing and clicking choose it.
8. Every line grows from tail to head, as the Tanakh's commentator lines do.

## Not yet looked at

- The moiré zooms (0.25, 0.22) on density 1.5 and 2. The lines are drawn over the squares, which do
  not change, by the same code as the Tanakh's commentator lines.
