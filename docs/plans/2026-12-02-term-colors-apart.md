# Search colors far enough apart to tell at a glance

Status: design, waiting on Danyel.

## The problem

Searching the Talmud for `תוכחה, לשון הרע` gives the two terms violet (`#d787e9`) and pink
(`#f97d9e`), and on the map their dots are hard to tell apart (#715). A term's color comes from a
hash of its first letter, so any two of the five search colors can meet; the closest pair sets how
bad the worst search looks.

The five search colors are OKLCH hues 215, 50, 320, 125 and 5 (`TERM_PALETTE` in
`packages/shell/src/overlays/palette.ts`), all at the same lightness. Violet (320) and pink (5)
are 45° apart; every other pair is 75° or more. They also differ mostly along the blue–yellow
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

## The change

A is a two-line change to the hue lists in `palette.ts`. The palette test already checks equal
lightness and a floor on distance; its floor (0.06) is what let violet and pink through, so pairs of
search colors get a higher floor of their own, just under the new closest pair. The share cards and screenshots
that show search or picks are redrawn, and the tour's color name checked by eye.
