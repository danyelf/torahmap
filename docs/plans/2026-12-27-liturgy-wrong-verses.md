# The liturgy map names the verse each sentence quotes, not another with the same words

Status: parked until #799 settles how quotations are found; not built (#833). Danyel has agreed the
rules below.

## The problem

The liturgy map finds quotations by comparing words: a sentence quotes a verse when they share four
words in a row (`quoted()` in `scripts/liturgy/build.py`). It goes wrong in two ways, and the Tanakh
map's Liturgy overlay, drawn from the same data, shows both.

1. **Several verses have the words, and it names the wrong one.** It always takes the earliest in the
   Tanakh. The issue found two such verses. There are many more: 27 different sentences, repeated across
   the days.
2. **The words match by chance.** "אתה הוא יהוה אלהינו" is ordinary Hebrew, not a quotation of Jeremiah
   14:22. The issue found seven such verses. I read every match of up to seven words that covers less
   than 60% of its verse, and found an eighth: Lamentations 4:12, credited 25 times for "כל יושבי תבל
   כי", mostly in Aleinu.

The morning service says I Chronicles 16:8–36 in one piece. The overlay today has gaps in it, because
those verses are also in Psalms or Isaiah:

![I Chronicles 16 in the Liturgy overlay, today and with the change](2026-12-27-liturgy-wrong-verses/chronicles-16.png)

*Left, today: 16:34 is "not quoted in these services". Right, with the change (real map, prototype data).*

## The change

**1. Between verses that match equally well, take the one next to what is being said.** Look at the
five sentences before and the five after. Use only the quotations there that have no such tie. Take
the tied verse nearest to one of them in the same chapter, looking first within the same paragraph of
the prayer book. With no neighbor in the chapter, the earliest verse wins, as now.

This corrects 115 sentences, 27 of them different. Among them:

| Words | Today | With the change |
|---|---|---|
| וידבר יהוה אל משה לאמר | Exodus 6:10 | Exodus 13:1, Exodus 30:17, Leviticus 6:1 or Numbers 28:1, whichever follows |
| הודו ליהוה כי טוב | Psalms 106:1 | I Chronicles 16:34, Psalms 118:1, 118:29 or 136:1 |
| ויאמר יהוה אל משה לאמר, before the paragraph on tzitzit | Exodus 31:12 | Numbers 15:37 |
| וכתבתם על מזוזות ביתך, in the Shema's second paragraph | Deuteronomy 6:9 | Deuteronomy 11:20 |

**2. A short list of phrases, kept by hand, for what no neighbor can settle.** It sits beside `QUOTES`,
the list that already names verses the matching misses. Each phrase is either nobody's quotation, or
one verse's:

| Phrase | Credited today | Should be |
|---|---|---|
| וסמך ידיו על ראשו | Leviticus 1:4 | none |
| כי אתה יהוה אלהינו | Jeremiah 3:22 | none |
| אתה הוא יהוה אלהינו | Jeremiah 14:22 | none |
| העיר הזאת ועל כל | Jeremiah 19:15 | none |
| מלך יושב על כסא | Proverbs 20:8 | none |
| כל יושבי תבל כי | Lamentations 4:12 | none |
| יהוה אלהינו על כל | Daniel 9:14 | none |
| ככתוב בתורת משה איש האלהים | Ezra 3:2 | none |
| לא ינום ולא יישן | Isaiah 5:27 | Psalms 121:4 |
| על פי יהוה ביד משה | Numbers 4:37 | Numbers 9:23 |

The last two are new. Sefaria links Psalms 121:4 to the same prayer (Nishmat). It has no link for the
other: Numbers 9:23 is the verse usually cited for the words said as the Torah is raised, from my
own knowledge, and Danyel confirmed it.

## What it does to the data

- 203 sentences change, counting each repeat. The verses named go from 1,251 to 1,257: 20 leave, 26 join.
- Against Sefaria's hand-made links (`compare_links.py`), sentences where both name the same verse go
  from 4,342 to 4,381. Those naming a parallel verse go from 108 to 70, and outright disagreements
  from 8 to 5.
- The number five does not matter much: 5, 6, 8 and 10 sentences each way give identical results; 4
  misses one sentence, and 15 changes eight more.
- I read all 44 different changes. Longer matches, and those covering most of a verse, were not read
  for chance phrases.

## Approaches

**For the wrong verse:**

- **A. Neighbors, five sentences each way, same paragraph first (chosen).**
- **B. The same paragraph only.** Simpler, but it misses Psalm 118:29, since in Hallel each verse is a
  paragraph of its own.
- **C. Sentences each way, ignoring paragraphs.** Also simpler, but it takes the "וידבר" that opens Leviticus 6 for one in Exodus 30, which the paragraph before quotes.

**For the chance phrases:**

- **A. A list by hand (chosen).** Ten lines, and each can be checked by reading it. A new edition or a
  new day could bring new ones, which someone has to notice.
- **B. Skip phrases common in the Tanakh.** Does not work: seven of the eight are in exactly one verse.
- **C. Need five words instead of four.** Leaves Ezra 3:2, which shares five, and drops about 60
  verses that are really quoted, such as "וזה זכרי לדר דר" (Exodus 3:15).

**When to build it:** after #799, which may replace the matching with one dataset shared with the
siddur. If the matching stays, build this as written. If it goes, the two rules, the list of phrases
and the corrected verses are what the shared dataset has to get right.

## How it would be built

- `quoted()` also takes the neighboring quotations, and says which of its matches were tied.
  `day_data()` goes over a service twice: once to find the certain ones, once to settle the ties.
- `tanakh_index()` applies the list: a run of words on it points to its one verse, or to none.
- Regenerate `public/data/liturgy/`. No page code changes.
- Tests in `test_build.py`: a tie goes to the neighbor's chapter; the same paragraph beats a nearer
  verse outside it; with no neighbor the earliest wins; a listed phrase quotes nothing, or its one verse;
  a longer quotation containing a listed phrase is still found.
- `prototype.py`, beside the picture, holds a copy of `quoted()` with these rules and prints the
  figures above. It goes once this is built.
