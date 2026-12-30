# Verse links Sefaria has and the Talmud map lacks

Status: proposed (#869). Nothing is built.

## The problem

Sefaria's export has 24,870 links from a verse to a Babylonian Talmud passage. For 4,349 of them the
map has no citation of that verse in that passage, so the Tanakh's Babylonian Talmud overlay leaves
the passage out. Which side is missing something?

## The answer

Both, for different links. The map drops about a third of them itself, and that is easy to fix.
Most of the rest are passages about a verse's subject that do not quote it, or links Sefaria has in
the wrong place.

| Why the map lacks it | Links | Who is right |
|---|---|---|
| The English names it inside a range or a list, "(see Deuteronomy 21:1–9)", and the map reads only the first verse | 1,427 | Sefaria |
| The passage does not hold even two of the verse's words in a row. Most are about the verse's law or story; some name the wrong verse | 1,503 | Mostly neither: they count different things |
| The map cites the verse within 3 segments | 670 | Not read; the citation is there to follow |
| The map cites it further off on the same page | 211 | The map, in the ones read |
| Sefaria links a range the English does not name in full | 183 | Mostly neither |
| The words are there, and also in another verse, which the map cites there: Exodus 29:39 and Numbers 28:4 | 117 | Both |
| Three or more of the verse's words in a row are there, and neither edition names it | 65 | Sefaria, in about 45 |
| Two of its words in a row are there: often a name, "the shewbread" | 120 | Mixed |
| The same verse and passage, linked twice | 53 | Counted twice |

`causes.py`, beside this file, sorts the links by these rules. A random 50 of the 3,584 with no
citation within 3 segments were also read one at a time; the table is on the issue.

## Proposed change

The bundle reads every verse a reference in the English names, not only the first.

- "(see Deuteronomy 21:1–9)" cites all nine verses, and "(see Leviticus 19:13; Deuteronomy 24:15)"
  both.
- On the Talmud map nothing changes: the reference stays one link, to its first verse.
- On the Tanakh's overlay, each verse of the range lists the passage and counts it.

This adds 2,126 links to the 20,723 there now (10%): 2,019 from ranges and 107 from lists. 430 verses
that show no passage get one (6,945 become 7,375). The largest change is Deuteronomy 21:1–9, the
heifer whose neck is broken: verse 2 goes from 5 passages to 20, verse 4 from 11 to 24. The
map would then match 88% of Sefaria's links, up from 83%.

**Long ranges.** A range of more than ten verses keeps its first verse only, as now: at most 105 of
the 1,276 ranges, such as "(see Numbers 5:11–31)". Ten is the limit References already uses for
Sefaria's ranges (`MAX_RANGE_VERSES`).

## Approaches

1. **Read the whole reference.** (Recommended.) It fixes the largest cause that is the map's own, from
   text the map already ships, and a passage opened from a verse still names that verse.
2. **Also add the quotations neither edition names**, about 45, such as Psalms 15 through
   Makkot 24a. `citation-corrections.json` can only change a citation that exists, so it would need a
   new kind of entry, and someone who reads Hebrew to check each one. That is 45 links beside 22,849.
3. **Take Sefaria's links as they are.** It would match Sefaria fully, but about 1,500 passages would
   open with no trace of the verse, and Sefaria's mistakes would come too. The overlay was approved on
   the rule that a passage opened from a verse names it.

## How it would be built

- `scripts/talmud/englishCitations.ts`: the finder reads what follows the first verse, and a
  `Citation` gains an optional list of the other verses it names. It stops at words that are no
  verse, "(Leviticus 1:4, and Rashi there)".
- `scripts/talmud/verses.ts`: a segment counts for those verses too.
- Rebuild `public/data/talmud/`.
- Tests: a range, a list in one chapter, a list across books, a range past ten verses, a range past
  its chapter's end, and trailing words.

## Not checked

- The "about 45" comes from reading the matched words of the 65, not each whole passage.
- 670 near misses were counted, not read.
- The export used is Sefaria's of 1 December 2026. Its totals are those the issue gives.
