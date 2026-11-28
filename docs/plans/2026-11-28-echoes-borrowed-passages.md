# Echoes: borrowed passages, found on dictionary words

**Issue:** #438
**Date:** 2026-11-28
**Status:** Design, waiting on Danyel. Questions on the board; this doc takes the default answer to each.

## The problem

Echoes pairs two verses when they share at least N words in a row, spelled the same. That
misses most of the famous retellings, because the copy rewords: Chronicles spells David דויד
where Samuel spells דוד, adds an "and", swaps a preposition. Of the 51 verses of 2 Samuel 22,
only 12 find their partner in Psalm 18 at 5 words.

The design of 2026-10-27 named two next steps: **borrowed passages** (runs of consecutive verses
matching consecutive verses, treated as one thing) and **matching on dictionary words** (the
ETCBC lexeme of each word, which the search already uses) instead of spellings.

## What the measurements say

From `scripts/overlays/echoes/spike-lexemes.ts`, a throwaway run on the data already on disk.
"Dictionary words" drops the conjunction and article morphemes, so ויאמר and יאמר match. Each cell
is the checklist verses that find their partner, at 5 words:

| | Ps 14→53 | Ps 60→108 | Ex 25–31→35–40 | 2 Sam 22→Ps 18 | Isa 36–39→2 Ki | Chr→Sam/Ki |
|---|---|---|---|---|---|---|
| Spelling, single verses (today) | 5/7 | 7/14 | 71/243 | 12/51 | 69/90 | 341/1765 |
| Dictionary words, single verses | 5/7 | 7/14 | 105/243 | 21/51 | 73/90 | 401/1765 |
| Spelling, passages | 7/7 | 8/14 | 79/243 | 10/51 | 74/90 | 399/1765 |
| **Dictionary words, passages** | 7/7 | 8/14 | 127/243 | **39/51** | 75/90 | 466/1765 |

(A passage here is at least 3 matched pairs, each next pair at most 6 verses on from the last on
both sides; every verse between its ends counts. Ps 60 and the Chronicles totals include verses
with no parallel at all, so they can never reach the full count.)

Dictionary words alone add a little; passages alone add a little; together they triple
2 Samuel 22 / Psalm 18. They are one feature, not two.

The 425 passages found run from 2 Kings 18–20 ≈ Isaiah 36–38 (65 pairs) and 1 Kings 7–8 ≈
2 Chronicles 4–6 (55) down to three-pair ones. The short ones mix real doublets (Jeremiah 49:14–16
≈ Obadiah 1:1–4, Jeremiah 6:13–15 ≈ 8:10–12, Leviticus 23 ≈ Numbers 29) with chains of stock
formulas (the days of Genesis 1, Ezekiel's "the word of the LORD came to me", the closing notices
of the kings) and with a passage matching itself shifted by a verse (Exodus 39:25–29 ≈ 39:26–31).

## Approaches

1. **Dictionary words everywhere.** Echoes and passages both match on lexemes. The slider
   then counts dictionary words, and marking the shared words in a verse's text needs every
   word's lexeme on the page: the 4.5 MB `verse-morphology.json`, and the few dozen verses it
   divides differently from the printed text. Most cost, for the smaller of the two gains.
2. **Dictionary words find passages; single echoes stay on spelling.** *(Recommended.)* The
   generator finds passages from lexeme echoes and stores them; the per-verse echoes, the slider
   and the text marks stay as they are. Inside a passage the marks show what was copied word for
   word, and the unmarked words show what the copy changed — which is the interesting part of
   a retelling.
3. **A toggle between spelling and dictionary words.** Two files and one more control, and the
   reader has to know what a lexeme is to choose.

## The design (approach 2)

**Data.** `generate.ts` also computes the lexeme echoes (from `search/verse-morphology.json`,
conjunction and article morphemes dropped) and chains them into passages. `echoes.json` becomes
`{ echoes, passages }`, `passages` a list of `[aFirst, aLast, bFirst, bLast]` reading-order
positions, plus the anchoring pairs each passage was built from. It adds a few KB. No backward
compatibility for the old file shape is needed.

**Which passages count.** At least 3 matched pairs; the two sides must not overlap; each next
pair at most 6 verses on, on both sides. Found once, at 5 dictionary words, and shown at every
slider setting: the slider sets single echoes, a passage is its own thing.

A passage starts and ends on an anchoring pair, so its ends are always anchors. Every verse of
`verse-morphology.json` has its dictionary words (23,206 of 23,206); the verses it divides
differently from the printed text don't matter here, since the lexemes are only compared in
order, never mapped back to printed words.

**On the map at rest.** A passage has one distance step, the one between its two first verses,
so it shows as one solid block of color. A verse's color is the farthest of its echoes at the
slider's setting and the passages it belongs to, as today's rule is the farthest echo. *(My call,
from the builder check.)*

**On hover or pin.** The verse's own echoes light as now. Its counterpart in each passage it
belongs to lights too, with a pointer: one verse per passage, found by placing the verse
proportionally between the two anchors around it and rounding. *(My call.)* The rest of the passage on both sides lights fainter, as the run of parallels
does today. This replaces the client's `echoRun` in `apps/tanakh/src/overlays/echoes/data.ts`,
which chains pairs at hover time; the passages are found once, in the generator.

**The panel.** Above "Parallel verses", one line per passage: "Part of a passage: II Kings
18:13–20:19, retold in Isaiah 36:1–38:8", each range clickable to travel there. The counterpart
is listed among the parallels and can be compared like any echo; the compare view marks the
words spelled alike, and leaves the reworded ones plain.

**Report.** `report.ts` prints the checklist table above and the passages, longest first, so
the cut-offs can be judged against the list. The spike script goes.

## Goals and non-goals

- Goal: the checklist parallels show at rest as solid blocks of color, and hovering any verse
  in one finds its partner, reworded or not.
- Not now: matching across reordered verses (Psalm 108 takes Psalm 57 and 60 out of order;
  each half is its own passage, which is right); a list of all passages in the UI; dictionary
  words for single echoes.
- Anti-goal: formula chains lighting up whole books as passages.

## Left to the builder

- How to keep formula chains out. The first thing to try: a passage needs at least one anchoring
  pair whose shared run is not a formula (a phrase in more than some number of verses, the
  measure `formulas-report.ts` already takes). Judge it against the report's list.
- Whether a verse in two passages (Numbers 7's princes) needs a cap on lit counterparts.
