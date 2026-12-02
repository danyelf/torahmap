# Search colors far enough apart to tell at a glance

Status: design, waiting on Danyel to choose a palette from the pictures.

## The problem

Searching the Talmud for `תוכחה, לשון הרע` gives the two terms violet (`#d787e9`) and pink
(`#f97d9e`), and on the map their dots are hard to tell apart (#715). A term's color comes from a
hash of its first letter, so any two of the five search colors can meet; the closest pair sets how
bad the worst search looks.

The five search colors are OKLCH hues 215, 50, 320, 125 and 5 (`TERM_PALETTE` in
`packages/shell/src/overlays/palette.ts`), all at the same lightness. Violet (320) and pink (5)
are 45° apart, as are orange (50) and pink; every other pair is 75° or more. They also differ mostly along the blue–yellow
direction, which is the one the eye loses first on small spots of color, and the dots are small.

Measured as distance in OKLab with the blue–yellow direction counted at half weight, to stand in
for small dots, violet–pink is 0.066 and the next-closest pair of search colors is 0.087.

## What to keep

- Every color equally light, so no term looks brighter, and so more common, than another (the
  palette test checks it).
- Search colors and pick colors (Talmud rabbis, VIS lists) apart from each other: both can be on
  the map at once.
- How a term gets its color (first-letter hash, next free on a clash) does not change.

## Approaches

![The palette now and the two options, as dots over lines of text](images/2026-12-02-term-colors.png)

The picture is drawn, not taken from the map: each panel puts every pair of search colors side by
side as dots of three sizes. The dashed squares are the pick colors.

**A. Space the five search hues evenly (recommended).** Hues 226, 82, 298, 154, 10: blue, gold,
violet, green, pink, 72° apart, in the same order of names as now, so the tour's "Jacob in violet"
still reads true. The closest pair of search colors goes from 0.066 to 0.098. The four pick colors
move into the gaps, to hues 46, 118, 190, 262 (orange, olive, teal, periwinkle); the closest
search–pick pair stays about where it is now (0.045 against 0.050 today). Every color changes a
little, and the pick colors change more.

**B. Keep the hues; make pink a deep red.** Only one color changes (to `#da4149`), and it
separates most in the picture (0.100). But the red is darker than the rest, which breaks the
equal-lightness rule: on the dark map a red term would look sparser than it is.

Rejected: moving only the pink to another hue at the same lightness. Every free gap on the circle
is already next to a search or pick color, so the closest pair barely improves.


## Evenly spaced along what

Danyel asked which direction A spaces the colors evenly in, and pointed out that search colors 2 and
5 (gold and pink) look easy to confuse.

A spaces them evenly by **hue angle**: the five hues are 72° apart around the OKLCH color wheel, at
one lightness. Equal angles are not equal differences to the eye. Each hue reaches a different
strength (chroma 0.13 for blue, 0.16 for green), and on small dots the eye loses the blue–yellow
difference first. By the measure above, A's closest pair is blue–green (1–4, 0.098), then
violet–pink (3–5, 0.111); gold–pink (2–5) comes out at 0.140, among the farther pairs. That the
picture disagrees with the measure for 2–5 says the measure misses something: it may count
blue–yellow at too little weight, or warm colors at equal lightness look more alike than it says.

**C. Place the hues so the closest pair is as far apart as it can be.** Instead of equal angles,
search every set of five hues (4° steps) for the one whose closest pair is farthest apart by the
same measure. That is hues 244, 48, 300, 156, 100: blue, orange, violet, green, mustard, in that
order so violet stays third. The closest pair goes to 0.126 (now 0.066, A 0.098). It drops pink
from the search colors; the pick colors fill the gaps at hues 0, 74, 124, 200 (pink, amber, olive,
teal), and the closest search–pick pair improves to 0.064 (now 0.050).

![Now, A and C, as dots over lines of text](images/2026-12-02-term-colors-c.png)

C's 2 and 5 are orange and mustard, again two warm colors, and they look close in the picture
though the measure puts them at 0.143. So C only wins if the measure is right, and the 2–5 pairs
are where it looks most doubtful. With five colors at one lightness, some pair is always near
72° apart; which one looks closest is a judgment by eye on the picture, not something the measure
settles.

## The change

A or C is a two-line change to the hue lists in `palette.ts`. The palette test already checks equal
lightness and a floor on distance; its floor (0.06) is what let violet and pink through, so pairs of
search colors get a higher floor of their own, just under the new closest pair. The share cards and screenshots
that show search or picks are redrawn, and the tour's color name checked by eye.

## More rotations, and more room for warm colors

Danyel found 2–5 still close in both A and C, asked to see more rotations of the hue circle with no
need to keep violet, and noted that warm colors look harder to tell apart, so they can have more
room.

**Rotations.** Five hues 72° apart, turned in 12° steps (R1–R6). Since 72° is a full turn of the
pattern, six steps cover every rotation.

![Now and six rotations of five equal angles](images/2026-12-02-term-colors-rotations.png)

**More room for warm colors.** At this lightness the warm side of the circle (pink through mustard,
hues 0–115) is narrow to the eye, and equal angles always put two colors in it, 72° apart. W1–W3
keep two warm colors but put them 90°, 105° or 120° apart around orange, and close up the cool
colors to share the rest. W4 puts one warm color on that side and four on the cool side.

![Now and four sets with more room between the warm colors](images/2026-12-02-term-colors-warm.png)

In every row the pick colors sit in the gaps between search colors. In W1–W4 an orange pick lands
in the wide warm gap, so a pick and a search color can meet there; picks are rarer on the map than
search terms.
