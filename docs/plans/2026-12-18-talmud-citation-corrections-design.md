# Talmud links on the wrong words: one code fix and a corrections file

**Issue:** #452
**Date:** 2026-12-18
**Status:** Proposed.

## The problem

A review of the Talmud's 14,760 Tanakh links found about 21 that sit on the wrong words. Ten cover
the Talmud's own prose, from the start of the segment. Eleven are one-offs: a quote nested inside a
quote, a word read as another, two common words of the wrong verse, a quote split in the wrong
place. The issue lists them all. The links need only be good enough, so the aim is to fix these
cases without changing the many links that are already right.

## What causes the ten prose-covering links

`quotesIn` (`scripts/talmud/citations.ts`) reads a segment whose first ״ closes a quote as a quote
that runs on from the segment before, so the quote starts at the segment's first character. That is
right when the segment before ended inside a quote, and wrong when the closing mark is a stray.
Measured on the shipped text: 111 segments begin with a closing mark. In 89 the segment before ended
inside a quote. In the other 22 it did not, and 6 of those carry a link. Five of the six are on the
issue's list (Makkot 19a:6, Keritot 19b:13, Bava Batra 25b:8, Bava Batra 122a:7, Sanhedrin 47a:19).
The sixth, Menachot 86b:7, is already right because the verse begins the segment.

The other five on the list have other causes. Three put the verse in ׳…׳ inside a longer ״…״ quote
(Ketubot 8b:10, Bava Batra 73a:10, Shabbat 137b:8). These are the only three links with a nested
quote. Two have a word of prose inside the editor's quote marks (Makkot 10a:17 "מאי דכתיב",
Kiddushin 6a:4 "שנאמר").

## Approaches

1. **Corrections file only.** One hand-written entry for each of the 21. Simple, but it fixes only
   the cases already found, and five of them share one cause.
2. **Code fix for stray quote marks, plus the corrections file for the rest.** (Recommended.) The
   code fix is a few lines and also covers stray marks in text that is regenerated later. About 16
   entries remain for the file.
3. **More rules in code:** parse nested ׳…׳ quotes, or trim every quote link to the words that hold
   its verse. Rejected. There are only three nested quotes, and ׳ is also the abbreviation mark
   (ה׳, כו׳, וגו׳), so a parser is easy to get wrong. A trial of the trim on the shipped links
   changed 1,906 of 14,611 of them. In a sample of those, most got worse: verse words spelled
   differently, or after a maqaf, were cut off.

## Design

**Stray closing marks.** A quote runs on from the segment's start only when the segment before
ended inside a quote. `citationsByPlace` already walks the segments in order. It tracks whether the
last segment that had any ״ ended inside a quote, and passes that to the placer. Without it, a
leading closing mark is ignored, and the words after it are placed like any words outside a quote.
Makkot 19a:6 then links "אשר נשבע ה׳ לאבתינו" as three or more of the verse's words in a row.

**Corrections file.** `scripts/talmud/citation-corrections.json`, one entry per link:

```json
[
  { "segment": "Ketubot 8b:10", "verse": "Genesis 18:19", "words": "כי ידעתיו למען אשר יצוה את בניו וגו׳" },
  { "segment": "Niddah 31a:23", "verse": "Leviticus 13:29", "meant": "Leviticus 12:2", "words": "אשה כי תזריע וילדה זכר" },
  { "segment": "Arakhin 21a:1", "verse": "Leviticus 27:2", "meant": "Leviticus 27:14", "words": "איש כי יקדיש ביתו קדש" }
]
```

- `segment` is written as the popup's title writes it. `verse` is the verse the citation names now.
- `words` is the text to link, without vowels, matched against the segment with its vowels ignored.
- `meant` (optional) replaces the verse, for the cases where Wikisource names the wrong one. Wikisource
  names the wrong verse when the quoted words are not in the verse it names and are word for word
  in another: Arakhin 21a:1 quotes "איש כי יקדיש ביתו קדש", which is Leviticus 27:14, not 27:2.
- When the words quoted are in no verse, the entry shows the reference in place of a link (Danyel's
  choice). None of the cases checked so far needs this, so the format gains it (`"words": null`)
  only when one does.
- The bundle applies the file after placement, in `citationsByPlace`. It fails, naming the entry,
  when the segment has no citation of that verse, when the words are not in the segment, or when
  they appear more than once. A stale entry fails and is not silently ignored.

The entries are the 11 one-off cases, the three nested quotes and the two with prose in the quote
marks. Two of the "two common words" cases turn out to be Wikisource naming the wrong verse:
Arakhin 21a:1 (27:14) and Bava Batra 120b:9 (Leviticus 23:44, not 16:1). Danyel agreed to include
the links already known to name the wrong verse (Bekhorot 53b:7, Keritot 27b:1, Nazir 28a:2,
Pesachim 37a:18, Chagigah 17b:9). Gittin 57a:13 stays on Jeremiah 3:19: its "אֶרֶץ צְבִי" is
closer to Daniel 11:41's "אֶרֶץ הַצְּבִי", but Jeremiah speaks of the land's beauty, as the
Gemara does, and Daniel of its destruction. I choose the words for each. The PR lists every entry with its before and after so that
someone who reads Hebrew can check them.

**Tests** (`scripts/talmud/__tests__/citations.test.ts`): a leading closing mark runs a quote on
only after a segment that ended inside a quote. A correction moves a link or changes its verse.
A correction whose segment, verse or words are missing fails, and so
does one whose words appear twice. A test also checks that the shipped file is valid: every
entry's segment and verse exist.

## Not in scope

- The 149 citations shown as references. Danyel is fine with them as they are. The file can take
  them later, one entry at a time.
- Any other change to how quotes are placed.

## Left to the builder

- The Sefaria export files are downloaded again (`verify-coverage.ts`, 37 of 37 tractates pass).
  Sefaria has corrected spelling since the last build: rebuilt with today's code, 308 segments
  change, 260 of them in one word (כְּווֹתֵיהּ becomes כְּוָותֵיהּ, for example), and one link
  changes (Chullin 49a:18, the same words with a stray dagesh gone). The fix ships on the new text,
  and the PR says so.
- `scripts/talmud/diff-shipped.ts` lists every segment and link that differs from a git revision.
  After the rebuild, every changed link other than Sefaria's own should be one of the listed cases.
  Menachot 86b:7 should keep its link on the same words.
