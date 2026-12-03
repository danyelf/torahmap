# Search colors far enough apart to tell at a glance

Status: design, waiting on Danyel: approve S1 with teal kept for a fifth term.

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

## The pattern in what looks close

Danyel judged W1–W4 by eye and named the pairs that are too close: 1–4 and 3–5 in W1, 1–3 and
3–5 in W2, 2–5 and 3–5 in W3, 1–3 and 3–5 in W4. Drawn on the hue circle:

![The pairs Danyel called too close, on the hue circle](images/2026-12-02-term-colors-judged.png)

- **From sky blue round through violet and pink to orange, 64–68° is not enough.** Sky blue
  (235°) and violet (295–303°) are called close in every set that has both. So are violet and pink
  (W2), periwinkle and pink (W4), pink and orange (W4), and pink and mustard even at 90° (W1). The
  crowded stretch is not only the warm side but the whole half of the circle from blue to orange.
  It is not a rule without exceptions: pink and violet were not called close in W1 (67°) or W3
  (60°), nor sky blue and periwinkle in W4 (220° and 285°).
- **From mustard through green to sky blue (hues 100–235), 60–68° is enough.** Six such pairs
  were not called close; the one that was, teal and sky blue in W3, is the narrowest at 60°.
- **The distance measure used above does not predict any of this.** The flagged pairs measure
  0.14–0.21 and the pairs not flagged 0.14–0.17, so the measure cannot tell them apart. The
  picks above that relied on it (A's numbers, C's search) should not be trusted.

So the circle is not even to the eye at this lightness: one stretch needs about 65° a step, the
other more than 80°, and pink to mustard more than 90°. Five colors at one lightness do not quite
fit. Three ways to follow the pattern:

![Three sets that follow the pattern](images/2026-12-02-term-colors-pattern.png)

- **P1. Mustard to sky blue 65° apart, the rest 75–80°.** Hues 30, 170, 315, 105, 235. Three
  colors on the side that tolerates small steps, and the other two get the widest steps that are
  left. Coral and mustard (75°) may still look close, since pink and mustard at 90° did.
- **P2. Four search colors, not five.** Hues 20, 160, 290, 225, about 90° apart where the pattern
  needs it. A fifth term then shares a color with an earlier one, as a sixth does today.
- **P3. P1 with a light yellow for the mustard.** Yellow is naturally a light color; at the shared
  lightness it turns into a dull mustard, which may be why pink and mustard looked close at 90°.
  This breaks the rule that every color is equally light, so a yellow term may look denser than it
  is.

## Blue and green, saturation, and four colors

Danyel pointed out that P1–P3 ignore his other complaint: blue and green too close. The section
above set teal–sky blue in W3 aside as the narrowest pair, but P1 puts teal and sky blue 65° apart
and P2 puts green and sky blue 65° apart, barely more than the 60° he flagged. So no stretch of
the circle gets by on 65°. If every step needs about 70° and the warm side more than 90°, five
colors need more than 370°, and the circle has 360.

**Saturation.** Danyel wants lightness held constant, since a lighter term looks denser when zoomed
out, but is open on saturation. At lightness 0.74 there is little to gain: the screen cannot show
much stronger blues, teals, oranges or pinks at that lightness, and today's colors are already
within about 10% of the most it can. Only green and violet could get much stronger (green from 0.16
to 0.23 in OKLCH chroma), and a stronger green would look louder than the rest. S1 and S2 are P1
and F2 at full saturation: S1 looks nearly the same as P1.

**Four colors.** P2 was not really 90° apart (two of its steps were 65°). F1 spaces four colors
evenly; F2 gives the warm pair 110° and the rest 80–85°. Since the number of terms is the number of
search colors (`MAX_TERMS` in `packages/search/src/terms.ts`), four colors means at most four terms.

![P1, four-color sets, and both at full saturation](images/2026-12-02-term-colors-saturation.png)

**Another way: choose which pairs meet.** A term's color now comes from its first letter, so any
two of the five can meet, even in a two-term search. If terms instead took colors in the order
they are typed, the first two would always get the pair farthest apart, the first three the best
three, and the closest pair would only meet in a search of five terms. The cost is that a word no
longer keeps its color from one search to the next.

## Chosen: S1, with teal only for a fifth term

Danyel chose S1 (coral, teal, violet, mustard, sky blue at full saturation) and a rule for handing
out its colors:

- A term's color still comes from a hash of its first letter, and a clash still steps to the next
  free color, but both only over the four colors coral, violet, mustard and sky blue.
- Teal is used only when all four are taken, so it appears only in a search of five terms.

So any two of the four can meet, even in a two-term search, and the pairs that sit 65° apart (teal
with mustard, teal with sky blue) only meet when five terms are on the map. Among the four, the
closest steps are coral–mustard and violet–coral, both 75°; sky blue to violet is 80° and mustard
to sky blue 130°.

The change, in `packages/shell/src/overlays/palette.ts` and `packages/search/src/terms.ts`:

- `TERM_PALETTE` becomes hues 30, 315, 105, 235, 170 (coral, violet, mustard, sky blue, teal),
  with teal last, at the strongest each hue reaches at this lightness rather than capped.
- The first-letter hash and the step to a free color run over the first four places; a term whose
  four are all held gets the fifth. `MAX_TERMS` stays five.
- The pick colors move into the gaps the search colors leave: hues 68, 138, 202 and 275. The gap
  between violet and coral (around 352) is left empty, since that stretch is where colors looked
  closest.
- The palette test's distance floor for pairs of search colors rises to just under the new closest
  pair, and the share cards and screenshots that show search or picks are redrawn.
