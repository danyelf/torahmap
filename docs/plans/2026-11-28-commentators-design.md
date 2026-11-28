# Five commentators under Commentary (#116)

Status: design, waiting on Danyel. 2026-11-28.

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
book he is commenting on (those stay in Quoting Commentary), and the rename in #194.

## What counts

A verse's count for a commentator is the number of that commentator's comments on it: links in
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
  unchanged; it grows by an estimated 15–20 % (about 43,000 small numbers on 2.7 MB).
- **Who the five are** is written once in the catalog (`packages/overlay-catalog`) as the names
  the menu shows and the link carries. The Python script needs the same five to know what to
  count; it can't import TypeScript, so it keeps its own list, and a test that the shipped data
  is valid checks that every commentator the menu offers has counts in `counts.json` (and the
  reverse). That test fails only when the two lists drift.
- **Overlay.** `countIn` reads a commentator's count when the category is one of the five.
  Zero draws as the existing "never linked" shade, so silence looks like silence.
- **Hover.** "3 comments by Rashi" / "no comments by Rashi", in place of "… references in …".
- **Description.** One clause in the overlay's description saying a single commentator can be
  chosen.

Left to the builder: the exact shape of the new field in `counts.json`, the hover wording, and
whether the overlay's unit tests get a commentator case (they should).

## Open questions for Danyel

1. Category menu or a separate Commentator menu? (Recommend A, the Category menu.)
2. #194's rename: in this PR, or in its own PR straight after? (Recommend straight after, so each
   PR is about one thing; the name under which these five sit reads fine either way.)
3. A count of comments, or only "writes here / doesn't"? A count shows where Rashi says a lot,
   and zero still reads as silence. (Recommend the count, matching the rest of the overlay.)
