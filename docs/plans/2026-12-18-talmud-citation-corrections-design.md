# Talmud links on the wrong words: one code fix and a corrections file

**Issue:** #452
**Date:** 2026-12-18
**Status:** Built. The build changed two things: `occurrence` in place of `first`, and a geresh
at the end of `words` (see below).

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
- `occurrence` (optional, a number from 1) says which of several places the words appear the link
  goes on. Without it, words that appear more than once fail. Nazir 66a:10 needs the second
  ״וּמוֹרָה״ for Judges 13:5, which a `first` flag could not say.
- `words` is matched as whole words, by letter, with vowels and quote marks ignored, so "לא תשא"
  matches "מִ״לֹּא תִשָּׂא״" and the link covers the quote, not the prefix. The link ends on a
  geresh only where `words` does (ה׳, וגו׳): after other words it closes a quote in ׳…׳.
- The bundle applies the file after placement (`scripts/talmud/corrections.ts`). It fails, naming
  the entry, when the segment has no citation of that verse or two, when the words are not in the
  segment, or when they appear more than once without `occurrence`; and, naming the segment, when
  links overlap once every entry is made. A stale entry fails and is not silently ignored.

The entries are the 11 one-off cases, the three nested quotes and the two with prose in the quote
marks. Two of the "two common words" cases turn out to be Wikisource naming the wrong verse:
Arakhin 21a:1 (27:14) and Bava Batra 120b:9 (Leviticus 23:44, not 16:1). Danyel agreed to include
the links already known to name the wrong verse (Bekhorot 53b:7, Keritot 27b:1, Nazir 28a:2,
Pesachim 37a:18, Chagigah 17b:9). Gittin 57a:13 stays on Jeremiah 3:19: its "אֶרֶץ צְבִי" is
closer to Daniel 11:41's "אֶרֶץ הַצְּבִי", but Jeremiah speaks of the land's beauty, as the
Gemara does, and Daniel of its destruction. I choose the words for each. The PR lists every entry with its before and after so that
someone who reads Hebrew can check them.

Choosing the words changed three of the cases: Chullin 70b:9 is Leviticus 5:2, not 7:21 (5:2
holds twelve of the quote's words in a row, 7:21 five); Chagigah 17b:9 names the right verses and
needs a split, ״וּקְרָאתֶם״ for 23:21 and ״וּבְקֻצְרְכֶם״ for 23:22; and Zevachim 58b:16 links
Exodus 40:6 on the ״וְאֶת״ that opens its quote at the segment's end. Keritot 19b:13, fixed by the
code, also gets an entry, so its link takes in the quote's last word, בָּהּ.

**Tests** (`scripts/talmud/__tests__/citations.test.ts`, `corrections.test.ts`): a leading
closing mark runs a quote on only after a segment that ended inside a quote. A correction moves a
link or changes its verse. A correction whose segment, verse or words are missing fails, and so
does one whose words appear twice without `occurrence`. A test also checks the shipped data: each
entry's verse is linked on its words.

### References that name the wrong verse

Of the 149 citations shown as a reference in place of a link, 31 are there because Wikisource
names the wrong verse, and Danyel chose to correct them in this work. Each gets an entry with
`meant` and `words`, so it becomes a link on the quote. `scripts/talmud/reference-candidates.ts`
lists the references whose quote is word for word in another verse of the same book; the list
below is that report read by hand, plus four whose quote differs from the verse by a name or one
word (Genesis 15:8, Exodus 26:15).

**The Ten Commandments (18).** Wikisource numbers Exodus 20 and Deuteronomy 5 one verse earlier
than our Tanakh.

| Segment | Named | Meant | Words |
|---|---|---|---|
| Bava Metzia 5b:19 | Exodus 20:13 | Exodus 20:14 | לא תחמד |
| Bava Metzia 61b:2 | Exodus 20:12 | Exodus 20:13 | לא תגנב (occurrence 1) |
| Berakhot 20b:10 | Exodus 20:7 | Exodus 20:8 | זכור |
| Berakhot 20b:10 | Deuteronomy 5:11 | Deuteronomy 5:12 | ושמור |
| Berakhot 33a:35 | Exodus 20:6 | Exodus 20:7 | לא תשא |
| Makkot 2b:7 | Exodus 20:12 | Exodus 20:13 | לא תענה |
| Pesachim 47b:10 | Exodus 20:9 | Exodus 20:10 | לא תעשה כל מלאכה |
| Rosh Hashanah 24b:6 | Exodus 20:3 | Exodus 20:4 | אשר בשמים |
| Rosh Hashanah 24b:7 | Exodus 20:3 | Exodus 20:4 | אשר בארץ |
| Sanhedrin 10a:10 | Exodus 20:12 | Exodus 20:13 | לא תענה |
| Sanhedrin 61b:20 | Exodus 20:4 | Exodus 20:5 | ולא תעבדם |
| Sanhedrin 86a:15 | Exodus 20:12 | Exodus 20:13 | לא תגנב |
| Sanhedrin 86a:16 | Exodus 20:12 | Exodus 20:13 | לא תגנב |
| Shabbat 33b:8 | Exodus 20:7 | Exodus 20:8 | זכור |
| Shabbat 33b:8 | Deuteronomy 5:11 | Deuteronomy 5:12 | שמור |
| Shabbat 120b:11 | Exodus 20:3 | Exodus 20:10 | לא תעשה כל מלאכה |
| Shevuot 20b:9 | Deuteronomy 5:11 | Deuteronomy 5:12 | שמור |
| Yoma 86a:1 | Exodus 20:6 | Exodus 20:7 | לא תשא (occurrence 1) |

Zevachim 61b:4 is left as it is: Exodus 20:22 is meant, but the quote is the one word ״אֲבָנִים״,
said three times to compare it with other verses, so it belongs with the common words below.

**Other wrong verses (13).** The quote is in the verse meant, and not in the one named.

| Segment | Named | Meant | Words |
|---|---|---|---|
| Berakhot 7b:1 | Genesis 15:2 | Genesis 15:8 | ויאמר אדני אלהים במה אדע כי אירשנה |
| Megillah 31b:4 | Genesis 15:2 | Genesis 15:8 | ויאמר ה׳ אלהים במה אדע כי אירשנה |
| Taanit 27b:3 | Genesis 15:2 | Genesis 15:8 | ויאמר ה׳ אלהים במה אדע כי אירשנה |
| Shabbat 28a:2 | Exodus 26:4 | Exodus 26:15 | ועשית קרשים למשכן |
| Menachot 96a:6 | Exodus 25:12 | Exodus 25:30 | ונתת על השלחן לחם פנים לפני תמיד |
| Menachot 9b:3 | Leviticus 6:3 | Leviticus 2:9 | והרים הכהן מן המנחה את אזכרתה והקטיר המזבחה |
| Nedarim 35b:5 | Leviticus 13:12 | Leviticus 12:7 | זאת תורת הילדת |
| Sanhedrin 64a:2 | Leviticus 26:4 | Leviticus 26:30 | ונתתי את פגריכם על פגרי גלוליכם |
| Menachot 6a:16 | Leviticus 27:28 | Leviticus 27:32 | כל אשר יעבור תחת השבט |
| Menachot 77b:21 | Numbers 15:20 | Numbers 18:26 | ממנו תרומת ה׳ |
| Sotah 13b:9 | Genesis 44:24 | Genesis 44:31 | עבדך אבינו |
| Sanhedrin 109a:15 | Job 24:10 | Job 24:7 | ערום ילינו מבלי לבוש ואין כסות בקרה |
| Taanit 24b:9 | Psalms 47:2 | Psalms 44:2 | אלהים באזנינו שמענו אבותינו ספרו לנו פעל פעלת בימיהם בימי קדם |

The report also lists quotes that are in another verse but where the verse named fits what the
Gemara says, so they stay: Keritot 28b:7 and Pesachim 57b:2 (״אִם כֶּבֶשׂ״, read against the
verse's כשב), Sotah 9b:22 (״פַּעֲמֹן וְרִמֹּן״, Exodus 28:34 has פעמן זהב ורמון), Bava Kamma
26a:10 (״אִישׁ בַּעֲמִיתוֹ״, on damages, as Leviticus 24:19 is), and one-word quotes.

Every entry's words were checked against the shipped segment: each appears once, or has an
`occurrence`. The PR shows each before and after.

## Not in scope

- The other 117 citations shown as references (Pesachim 37a:18 is already an entry): a common
  word or a name, not a quote, or words changed on purpose. Danyel is fine with them as they are.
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
