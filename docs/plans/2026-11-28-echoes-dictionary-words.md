# Echoes: matching on dictionary words

**Issue:** #438
**Date:** 2026-11-28
**Status:** Built; waiting on Danyel's look.

## The problem

Echoes pairs two verses when they share at least N words in a row, spelled the same. That
misses much of the famous retellings, because the copy respells and reinflects: Chronicles
spells David דויד where Samuel spells דוד, writes ויאמר where the other has יאמר. Of the 51
verses of 2 Samuel 22, only 12 find their partner in Psalm 18 at 5 words.

## The design

Echoes matches on **dictionary words**: each printed word is read as the dictionary entries
(ETCBC lexemes) of its parts, the way the search's meanings mode reads it, with the attached
"and" and "the" dropped. So ויאמר, יאמרו and אמר are all "say", ביתו and הבית both "house",
and דוד and דויד the same name. Two verses echo when they share N dictionary words in a row.
Spelling is no longer matched anywhere.

Only the attached "and" and "the" go, not every conjunction: a word's last part is its stem and
is always kept, so אם "if" and כי still count as words.

What the reader sees change:

- **The words slider counts dictionary words.** An attached "and" no longer makes a word longer
  or shorter, so a setting reaches a little further than it does today.
- **The compare view marks a word as shared when it is the same dictionary word**, however each
  verse spells or inflects it. The marks no longer show what was copied letter for letter.
- **Opening Echoes loads `search/verse-morphology.json` and `search/lexicon.json`** (4.5 MB and
  0.5 MB, already shipped and loaded by the search), to mark those words. Neither holds up the
  map's colors; until both land, the marks fall on words spelled alike.
- **Hover is unchanged.** `echoRun` (`apps/tanakh/src/overlays/echoes/data.ts`) already grows a
  match verse by verse in both directions; with more verses matching, it grows further on its
  own. No passages are stored.

## What the measurements say

From `scripts/overlays/echoes/lexemes-report.ts`, on the data already on disk.

**The famous parallels**, verses that find their partner:

| | Ps 14→53 | Ps 60→108 | Ex 25–31→35–40 | 2 Sam 22→Ps 18 | Isa 36–39→2 Ki | Chr→Sam/Ki |
|---|---|---|---|---|---|---|
| Spelling, 5 words (today) | 5/7 | 7/14 | 71/243 | 12/51 | 69/90 | 341/1765 |
| Dictionary words, 5 words | 5/7 | 7/14 | 106/243 | 22/51 | 73/90 | 410/1765 |
| Spelling, 8 words | 2/7 | 2/14 | 28/243 | 4/51 | 52/90 | 139/1765 |
| Dictionary words, 8 words | 2/7 | 3/14 | 58/243 | 5/51 | 59/90 | 239/1765 |

(Ps 60 and the Chronicles totals include verses with no parallel at all, so they can never reach
the full count.)

**Stock formulas.** A formula is a run found in more than 15 verses ("and the LORD spoke to
Moses, saying"), the measure `formulas-report.ts` takes. The worry was that reading every form of
a word as one would make formulas match far more often. It does not:

| Words | Verses lit, spelling | of them only through a formula | Verses lit, dictionary words | of them only through a formula |
|---|---|---|---|---|
| 4 | 7,890 (34.0%) | 341 | 10,132 (43.7%) | 329 |
| 5 | 4,665 (20.1%) | 179 | 6,003 (25.9%) | 183 |
| 6 | 2,838 (12.2%) | 10 | 3,791 (16.3%) | 13 |
| 8 | 1,184 (5.1%) | 0 | 1,817 (7.8%) | 1 |

At 5 words, dictionary words light 1,354 more verses; 2 of them only through a formula. There
are 21 formulas instead of 18, and the biggest is the same 70-verse "speak YHWH to Moses to-say".
The busy books get busier, but through rarer phrases: II Kings goes from 45% to 52% of its verses
lit, Deuteronomy from 31% to 44%, Exodus from 34% to 45%; no book's formula-only share passes
4.4% (Ezekiel). The chapters that gain most are retellings and lists: 1 Chronicles 6, Pharaoh's
dreams told twice in Genesis 41, Nehemiah 7 / Ezra 2, Exodus 26–28 / 36, 2 Samuel 22 / Psalm 18.

So no guard against formulas is needed.

16 verses lit by spelling go dark (Genesis 33:19 / Joshua 24:32, Genesis 36:41 / 1 Chronicles
1:52), where the parse reads the words differently from the printed text. Reading the parse's
realigned words (below) brought back 10 of an earlier 26.

## The build

**Data.** `generate.ts` reads each verse through `dictionaryWords`
(`apps/tanakh/src/overlays/echoes/words.ts`), one entry per printed word: its lexemes joined, the
"and" and "the" dropped. For the 65 verses the page divides into words differently it reads the
parse's `realigned` words; a word the parse does not line up with keeps its spelling.
`echoes.json` keeps its shape and grows from 361 KB to 485 KB (80 KB gzipped).

**Compare view.** The same `dictionaryWords` gives `sharedStretches` each verse's words, so the
marks fall on the same printed words. The shell's `compareTexts` is now handed the compared verse
as well as its text, since the verse names its parse.

**Report.** `report.ts` prints the parallels from `checklist.ts`; `lexemes-report.ts` compares
spelling with dictionary words, beside the generator.

## Not now

- Stored passages, coloring the verses between matches that have no echo of their own.
- Matching across reordered verses (Psalm 108 takes Psalm 57 and 60 out of order).
- A toggle between spelling and dictionary words.
