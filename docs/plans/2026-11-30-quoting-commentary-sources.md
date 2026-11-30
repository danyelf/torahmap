# Where a commentator's citation comes from (#692)

Status: approved and built, 2026-11-30.

## The problem

Choose Ibn Ezra in the References overlay and the green squares are the verses he cites in
passing, while writing about some other verse. Hovering one says only "Ibn Ezra cites this in
passing". The reader then wants to know why: which verse he was writing about when he reached for
this one.

Sefaria's links export already says. Each link runs from the commentator's own comment
("Ibn Ezra on Exodus 2:2:3") to the verse it cites (I Samuel 1:20), so the passage he was writing
about is known for every citation. The script that builds `counts.json` reads that link and then
throws the passage away.

## What there is to show

Measured on the links export the map is built from:

| who cites | verses cited | citations | from a comment on a Tanakh verse | citations per verse: median, 99th percentile, most |
|---|---:|---:|---:|---|
| Rashi | 7,210 | 12,125 | 100% | 1, 6, 13 |
| Ibn Ezra | 6,191 | 10,668 | 99% | 1, 6, 22 |
| Ramban | 6,270 | 10,633 | 99% | 1, 6, 31 |
| Abarbanel | 4,233 | 6,177 | 96% | 1, 5, 14 |
| Radak | 2,932 | 3,696 | 100% | 1, 4, 8 |
| all of Quoting Commentary | 21,263 | 323,162 | at least 31% | 8, 100, 415 |

Two different pictures:

- **The five commentators.** A cited verse has one to three places it is cited from, and almost
  every one of them is itself a verse on the map. So the answer can be drawn on the map, and
  listed in full.
- **Quoting Commentary as a whole.** 6,172 works. A verse is quoted from eight places at the
  median and from 415 at the most (Genesis 1:1). Many of those places are not verses on the map:
  notes on the Maharal, commentaries on Pirkei Avot and on the Talmud. The "View on Sefaria" link
  in the verse's card already opens Sefaria's connections panel at Quoting Commentary, which
  lists every one of them with its text.

## Approaches

**A. Name the places, and list them in the panel.** The hover line becomes "Ibn Ezra cites this on
Exodus 2:2 and Exodus 18:3". When a cited verse is hovered or pinned, the overlay panel lists the
places, each a link that travels to that verse on the map, with a link to read his comment there
on Sefaria. No new drawing.

**B. A, plus pointers on the map (recommended).** While a cited verse is hovered or pinned, a
line grows from it to each verse he was writing about, the way Echoes joins a verse to its
parallels. This reuses the Echoes machinery whole: `pointersFor` and `grownPointersFor` for the
lines, `renderFocus` for the list. It shows at a glance whether he reached across the Tanakh or
next door, which is the thing the map is for; a list of names doesn't.

**C. All of Quoting Commentary as well.** A or B for every quoting work, not only the five. Costs
a new data file of about 323,000 citations (several megabytes, to be loaded only when that
category is chosen), and a list that has to be cut short ("and 380 more") on the most-quoted
verses. Sefaria's own panel, one click away, already answers it better than a cut-short list.

Danyel chose **B for the five commentators**, and no change for Quoting Commentary as a whole.

![Mockup: Ibn Ezra's layer, I Samuel 1:20 hovered, two lines to Exodus 2:2 and 18:3, and the list in the panel](images/2026-11-30-quoting-commentary-sources/mockup-ibn-ezra-cites.png)

*Mockup of B, drawn over today's Ibn Ezra layer (square positions approximate). I Samuel 1:20,
Hannah naming Samuel, is cited in Ibn Ezra's comments on Exodus 2:2 and Exodus 18:3.*

![Echoes today: I Samuel 31:1 pinned, a line to I Chronicles 10:1, its parallels listed in the panel](images/2026-11-30-quoting-commentary-sources/echoes-today.png)

*Echoes today, which B copies: the pinned verse, a line to its parallel, and the list in the
panel that travels there.*

## The design (B, the five commentators, both directions)

- **Data.** `process_sefaria_links.py` keeps, for each verse a commentator cites, the comments he
  cites it from: the comment's reference as Sefaria writes it ("Ibn Ezra on Exodus 2:2:3"). That
  replaces `citedBy` in `counts.json`, since who cites a verse is the set of names that have
  comments listed. About 43,000 citations: near 1 MB on a 3.9 MB file written out in full, less stored compactly; the
  builder should measure it.
- **Hover.** "Ibn Ezra cites this on Exodus 2:2 and Exodus 18:3"; past two places, "on Exodus 2:2
  and 4 other verses". A verse he both comments on and cites keeps saying both.
- **Panel.** While a cited verse is hovered or pinned, a list headed "Where Ibn Ezra cites it",
  one row per verse he was writing about: the verse, which travels there and pins it; the work
  ("Ibn Ezra on Exodus", "Ibn Ezra HaKatzar on Exodus"); and a link to read the comment on
  Sefaria.
- **Lines.** While a cited verse is hovered or pinned, a pointer grows from it to each verse in
  the list, in the "cites it in passing" color.
- **The other direction.** Hovering or pinning a verse he comments on (Exodus 2:2) lists the
  verses he cites in that comment, headed "What Ibn Ezra cites here", rows as above, and grows a
  line to each, in the same color. It is the same data read from the other end, inverted when
  the file loads rather than stored twice. A verse that is both commented on and cited shows both
  lists and both sets of lines.
- **Nothing changes at rest.** With nothing hovered, the layer looks as it does now: no lines.

How long the other direction's list gets, measured the same way (cited verses per commented
verse):

| who | verses with a citation in the comment | median | 99th percentile | most |
|---|---:|---:|---:|---:|
| Rashi | 5,751 | 1 | 10 | 29 |
| Ibn Ezra | 3,281 | 2 | 21 | 120 |
| Ramban | 1,565 | 5 | 33 | 72 |
| Abarbanel | 1,925 | 2 | 21 | 66 |
| Radak | 1,519 | 2 | 11 | 17 |

So the list is short almost always, and the panel scrolls for the few long ones; no cut-off.

Left to the builder:

- Ibn Ezra's long and short commentaries often cite a verse from the same verse (Exodus 18:4, both
  "Ibn Ezra on Exodus" and "Ibn Ezra HaKatzar on Exodus"). One line, two rows.
- A comment on no verse (some of Abarbanel's introductions, about 4% of his citations): a row
  with no travel link and no line.
- A cited verse in the same chapter as the comment: Echoes grows no line along a row of verses,
  and this shouldn't either.
- Pointers today are always drawn at rest, then grown for the focus. Showing none at rest may
  need a small change in `packages/engine/src/pointers.ts` (a resting length of zero, or a flag);
  the builder should find the smallest one.
- Whether the panel list shares code with the Echoes list or only its look.

## Decisions (Danyel, on the board, 2026-11-30)

1. Sources for the five commentators only; Quoting Commentary as a whole stays as it is.
2. The list in the panel and lines on the map (B).
3. Lines only while a cited verse is hovered or pinned; none at rest.
4. Both directions: a verse he comments on also lists, and draws lines to, the verses he cites
   there.

## As built

- `citedBy` keeps its name and becomes `{ text, from }`: `from` lists the citing comments' references,
  and the number of places is its length. A comment that cites a verse twice (once alone, once in a
  range) now counts once; that changes the count at 225 of 26,836 verse–commentator pairs, and the
  text the Sefaria link opens at 40 of them. `counts.json` grows from 5.0 MB to 6.2 MB, 467 KB to
  660 KB compressed.
- A pointer of length 0 shows only while grown: the one change in `pointers.ts`.
- Each pair of verses has a pointer each way, so a pair grows to meet from both ends, as in Echoes.
  The hovered verse wins over the pinned one when it has citations.
- The panel list shares the Echoes list's look, not its code: a row holds a verse that travels and
  a link per work, which a single button cannot.
- A comment on several verses is on its first; one on an introduction or a whole chapter is listed
  by its own name, with no travel and no line.
