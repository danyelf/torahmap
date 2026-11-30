# A meanings search finds a verse exactly where it marks a word (#325)

Status: design, waiting on Danyel.

## Where things stand

The issue began with three places deciding where a term matches: the search, the highlighter and
the result excerpt. Two of them have since become one. The excerpt now quotes the stretch the
highlighter marks (`excerptOf` and `matcherOf` in `packages/search/src/searching.ts`), and the
"contains the letters" fallback is gone. In substring and whole-word modes, the search and the
highlighter both go through `matchRanges` (`packages/search/src/matching.ts`), so they cannot
disagree there.

What is left is meanings mode. The search finds verses from the per-verse list of dictionary words
(`verse-lexemes.json`, through `versesFor`). The highlighter marks words from BHSA's word-by-word
analysis (`verse-morphology.json`, through `wordMatches`), and falls back to the spelling where
that analysis names nothing. These are two answers to the same question, and the issue is the
places where they differ.

## Measured today

I checked every dictionary word against every verse the list gives it: 268,183 pairs of word and
verse. For each pair I asked whether the highlighter marks a word, with the full search term (all
of a dictionary entry's merged meanings). I also checked the reverse: words marked in a verse that
the search does not find.

With the word-by-word file loaded:

| Disagreement | Cases | Where |
|---|---|---|
| Found, nothing marked | 12 | Joshua 21:36–37. Sefaria leaves them out and the page shows "—", but BHSA has them, so the list does too. |
| Found, nothing marked | 1 | II Samuel 7:22, אדני. Sefaria prints יְהֹוָה אֱלֹהִים where BHSA has אֲדֹנָי יְהוִה. The verse is lined up by letter, and no shown word is אדני, but the list still carries BHSA's word. |
| Marked, not found | 16 | Seven bracketed words written but not read (a ketiv with no qere), such as Ruth 3:12's (אם). BHSA has no reading for them, so the highlighter matches them by spelling. |

Before the word-by-word file arrives (it is 4.5 MB, fetched once the page is idle), marking is by
spelling only. Then 498 found verses show no mark, almost all of them two-word names such as בית אל
and בית לחם. Spelling also marks words that only share a spelling with the meaning searched for.

## Design

The simplest design that closes both directions has two parts.

**1. The list says what the page's words name.** `generate-lexeme-index.py` builds a verse's list
from the dictionary words of the words the page shows (`lexemes_shown`), not from BHSA's words.
For the 23,000 verses that line up word for word, nothing changes: the two are the same words.
For the 65 lined up by letter, the list loses any word the page does not show (II Samuel 7:22's
אדני). A verse with no words shown gets no list at all (Joshua 21:36–37). Today the generator
adds the shown words' meanings to BHSA's, and never takes any away.

Regenerate (BHSA is already downloaded, and only a virtual environment with text-fabric is
missing). The diff should touch only those verses. The existing check "encodes the word rule the
same way verse-lexemes.json does" (`apps/tanakh/test/unit/search-lexeme-index.test.ts`) changes
to the new rule, so the data cannot drift back.

**2. A word BHSA has no reading for is not a meanings hit.** Once the word-by-word file is in and
the verse lines up, `wordMatches` marks a word only if the analysis names it. The spelling
fallback stays only for a verse with no usable analysis: before the file arrives, or where the
page's words cannot be lined up at all. This closes the 16 reverse cases. Those words still match
in whole-word and substring mode.

Then I rerun the sweep. I expect zero in both directions once the word-by-word file is loaded.

## Other approaches considered

- **Only drop verses with no text** (the issue's last comment). This fixes 12 of the 13 found
  verses with no mark, but not II Samuel 7:22. It is also a special case of part 1, which covers
  any verse the page and BHSA word differently.
- **The search asks the highlighter about every verse** (#482, closed). The two agree by
  construction, but it costs 105 ms for יהוה and 215 ms for על.
- **List the unread bracketed words by spelling** instead of part 2. Then Ruth 3:12 would be
  found for אם. But that guesses which dictionary word a written form is, which is the one thing
  the word-by-word analysis is there to avoid, and it would mean seven hand-picked entries.

## Questions for Danyel

- **Before the word-by-word file arrives**, a meanings search finds verses from the list but marks
  by spelling, so בית אל is found and left unmarked. Recommended: leave it, since it is the
  moment between first draw and the file loading. The alternative is to hold the marks and
  excerpts until the file is in. I did not measure how long that moment lasts on a phone.
- **The unread bracketed words**: recommended, don't mark them in meanings mode (part 2).
  The alternative is to leave them marked by spelling.
- **The sweep itself** takes about 6 seconds over the whole Tanakh. Recommended: the corrected
  data check in part 1 is the test, and the sweep becomes a report kept beside the generator
  (`scripts/search/`). The alternative is to run the full sweep as a test.
