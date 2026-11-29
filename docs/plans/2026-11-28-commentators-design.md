# Five commentators under Commentary (#116)

Status: built, approach A. 2026-11-28.

## What it is for

The Commentary overlay shows how much later literature links to each verse. A reader who asks
"where does Rashi actually write, and where is he silent?" can't see it: the closest choice,
Category → Commentary, lumps hundreds of commentators together. This adds one commentator at a
time — Rashi, Ramban, Ibn Ezra, Radak, Abarbanel — each shading the verses that commentator
writes on.

Settled with Danyel on 2026-09-17 (issue comments):

- One commentator at a time; no comparing two, no overlap colors.
- Offered under Commentary, not as new overlays in the main menu.
- The fixed list of five above.
- No special case for gaps: a skipped verse and a book the commentator never wrote on are both
  zero and look the same.
- The overlay's one-line summary names the chosen commentator.

Non-goals: more commentators, comparing them, a commentator's citations of verses outside the
book he is commenting on (those stay in Quoting Commentary).

## What counts

A commentator comments on a verse when there is at least one link in
the Sefaria export whose connection type is `commentary` and whose other end is one of his works
on a book of the Tanakh ("Rashi on Genesis", "Abarbanel on Torah, Exodus"). Ranges are spread
over their verses as the existing script already does. This is the method behind the coverage
table on the issue (Rashi 14,804 verses in 39 books … Ramban 2,593 in 6), so that table is the
check that the builder got it right.

Rashi's commentary on the Talmud, and Abarbanel's on the Guide for the Perplexed, do not count:
neither is a commentary on a book of the Tanakh, even where Sefaria types one of their links
`commentary`.

## Approaches

**A. Five more choices in the Category menu (recommended).** The overlay already has a Category
menu; add a group "Commentators" right under "Verse commentary" with the five names. The link
reads `category=Rashi`. Everything that already follows the category follows the commentator for
free: the summary line ("Commentary · Rashi"), the legend's scale, and the
"open in Sefaria" link (`?with=Rashi`, which Sefaria's connections panel understands). One menu,
one link key, almost no new code.

```
Category: [ All linked texts        ▾]
            Verse commentary
              Commentary
              Quoting Commentary
            Commentators
              Rashi
              Ramban
              Ibn Ezra
              Radak
              Abarbanel
            Rabbinic
              Talmud …
```

**B. A second menu, "Commentator", shown when Category is Commentary.** Reads more like a true
submenu, and keeps the Category list short. Costs a second link key, a second control that
appears and disappears, and a rule for what the pair means (Category = Talmud with a commentator
set). More code for the same picture.

**C. Sub-rows under Commentary in the overlay menu itself.** The most literal "submenu", but the
overlay menu has no nesting today; it would be new menu machinery for one overlay, and every
story, link and summary path that knows "one overlay, its settings" would need to learn it.

A is the simplest that does what was decided; B and C buy only the look of nesting.

## The design (approach A)

- **Data.** `process_sefaria_links.py` also counts the five commentators and writes them into
  the same `counts.json`, beside each verse's categories but apart from them, so `total` (the
  sum of the categories) does not count Rashi twice. One file keeps the overlay's loading
  unchanged; see "As built" for what it grows by.
- **Who the five are** is written once in the catalog (`packages/overlay-catalog`) as the names
  the menu shows and the link carries. The Python script needs the same five to know what to
  count; it can't import TypeScript, so it keeps its own list, and a test that the shipped data
  is valid checks that every commentator the menu offers has counts in `counts.json` (and the
  reverse). That test fails only when the two lists drift.
- **Overlay.** A verse a commentator comments on draws in their color (see decision 4).
  One they pass over draws as the existing "never linked" shade, so silence looks like silence.
- **Hover.** "Rashi comments here" / "no comment by Rashi", in place of "… references in …".
- **Description.** One clause in the overlay's description saying a single commentator can be
  chosen.

Left to the builder: the exact shape of the new field in `counts.json`, the hover wording, and
whether the overlay's unit tests get a commentator case (they should).

## Decided on the board, 2026-11-28

1. The five go in the Category menu (approach A).
2. #194's rename goes in this PR.
3. A commentator's layer shows only whether they comment on a verse, not how much: one color
   for a verse they comment on, the unlinked shade for one they pass over. So `counts.json`
   stores, for each verse, the list of the five who comment on it rather than a count each.
4. Each commentator draws in a pair of colors from ColorBrewer's Set2: one for a verse they
   comment on, another for a verse they only cite in passing (a link from their commentary on
   another book, or one Sefaria does not type as a comment; Ibn Ezra on Psalms 10:3 reaching for
   I Kings 21:13 is one). A verse they both comment on and cite is split corner to corner
   between the two. `counts.json` lists those who cite a verse as `citedBy`.
5. The legend shows the commentator's short bio, the first sentence of their description on
   Sefaria.

## As built

Each commentator's verses and books, from the September 2026 export:

| commentator | verses commented on | books | verses only cited |
|---|---:|---:|---:|
| Rashi | 14,804 | 39 | 1,779 |
| Radak | 11,357 | 25 | 1,236 |
| Ibn Ezra | 10,821 | 29 | 2,394 |
| Abarbanel | 4,025 | 26 | 3,332 |
| Ramban | 2,592 | 6 | 5,062 |

Against the table on the issue: Abarbanel gains his five Torah books, which Sefaria titles
"Abarbanel on Torah, Genesis"; Ibn Ezra gains his short commentary on Exodus ("Ibn Ezra
HaKatzar on Exodus"). Rashi matches exactly; Radak and Ramban differ by one or two verses.

`counts.json` grows from 2.72 MB to 3.72 MB, or from 301 KB to 378 KB gzipped.
