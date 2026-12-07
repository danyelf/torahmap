# Related words: other words of the same root

**Issue:** #596
**Date:** 2026-12-01
**Status:** Built 2026-12-01 (A with data 1, no clicked-word menu yet). The families now come from BDB: see `2026-12-04-same-root-from-bdb.md`.

## The question

Search finds the word typed, in every form it takes: מלך finds מֶלֶךְ "king" and the verb "be king"
in all their spellings. It does not lead a reader on to the other words built from the same root,
such as מַמְלָכָה "kingdom". The issue asks whether the word data already holds those links.

It holds some of them. BHSA, the database the search index is built from, records a derivational
root for 1,357 of its 9,230 dictionary words. The generator used to copy it into `lexicon.json`;
#138 dropped it because nothing read it. It is still in BHSA on disk.

BHSA records a root only where it differs from the word's own dictionary spelling. מַמְלָכָה has
root MLK; מֶלֶךְ has none, because its spelling already is MLK. A verb's dictionary spelling is its
root. So the rule that reads the families out of BHSA is:

> a word's root is BHSA's root where it records one, otherwise the word's dictionary spelling.

The spelling keeps BHSA's marks that tell homographs apart, so מלך "counsel" does not join מלך
"be king". Hebrew and Aramaic are kept apart, as everywhere else in the search.

## What the data gives

From `scripts/search/related-words-report.py`:

- 1,040 families of two or more words, holding 2,825 dictionary words. Their words make up 147,306
  of the 426,590 words of the Tanakh.
- Most families are small: 654 have two words, 198 three, 97 four, and the largest has ten.

Where a family exists it reads right:

| Root | Family |
|---|---|
| MLK | מֶלֶךְ king, מלך be king, מַמְלָכָה kingdom, מַמְלֶכֶת kingdom, Malcam, Milcom, Hammoleketh |
| QDC | קֹדֶשׁ holiness, קדשׁ be holy, קָדוֹשׁ holy, קָדֵשׁ temple prostitute |
| CLM | שָׁלוֹם peace, שׁלם be complete, שֶׁלֶם final offer, שָׁלֵם complete, שִׁלּוּם reward |
| <LH | עלה ascend, עֹלָה burnt-offering, עַל height, מֹעַל lifting |
| CM< | שׁמע hear, Ishmael, שֵׁמַע hearsay, מִשְׁמַעַת subject, מִשְׁמָע rumour |

The gaps are as plain. BHSA leaves out many nouns built with a prefix or ending:

- שׁפט "judge" has only שֶׁפֶט "judgment", not מִשְׁפָּט "justice" (422 occurrences).
- חטא "miss" lacks חַטָּאת "sin" (293); זבח "slaughter" lacks מִזְבֵּחַ "altar" (401).
- מַלְכוּת "kingship" and מַלְכָּה "queen" are not in the MLK family.
- ישׁב "sit" has no family at all; מוֹשָׁב "seat" is not linked to it.

So BHSA alone gives a reader the obvious neighbours and misses many of the best-known derived
nouns. Nothing on the map says a list is incomplete, so a reader would take the gaps as the
language's.

## Approaches

### What the reader gets

![The two ways of showing related words, with מלך](images/2026-12-01-related-words.png)

**A. Related words listed in the open search row, each added as its own term (recommended).**
Under a term's meanings, a "Same root" list names the other words of the root, each with its
gloss, its verse count and "+ add". Adding one puts it in the search as a new term, narrowed to
that word, with its own color. The search itself does not change: each term still finds the word
it names, and each term keeps one color. The new term is an ordinary term, so the link, the
legend and the results need nothing new.

**B. A fourth mode, "root", beside substring, word and forms.** The term finds every word of the
root at once, in one color. Quicker when the reader wants the whole family, but the map no longer
shows which word is where, and it breaks "search finds the word typed". The data's gaps also get
harder to see: a missing מִשְׁפָּט is one row absent from a list in A, and an unexplained hole in
the count in B.

**C. Related words in the menu that opens on a clicked word.** The same list, offered from the
verse text. It needs the same data and the same "add as a term" action, so it can follow A.

The old related-root chips (removed in #71) looked like A, but their lists came from a spelling,
and most spellings could be several words, so the lists were wrong for most clicks. Here a list
comes from a dictionary word the reader has already chosen, only for the meanings left checked.

### Where the families come from

**1. BHSA's roots by the rule above (recommended to start).** Already on disk, no new source,
exact where it speaks. Its gaps are the ones listed above.

**2. Fill the gaps by stripping common prefixes and endings** (מ־, ת־, ־ה, ־ת, ־ות) and looking for a
verb. It finds מִשְׁפָּט, חַטָּאת, מִזְבֵּחַ, צְדָקָה and חָכְמָה, but also files אֱלֹהִים under "wail",
עוֹלָם under "hide", שְׁמֹנֶה "eight" under "be fat" and פַּרְעֹה under "let loose". Too many wrong
links to show a reader without checking each by hand. Rejected.

**3. A dictionary that records derivations**, such as Strong's or BDB, where מִשְׁפָּט is marked as
derived from שׁפט. It would close most gaps. But those dictionaries number words their own way,
not BHSA's, so every entry has to be matched to a BHSA dictionary word, and a new source has to be
downloaded. Worth it if A proves useful and the gaps show; the same list and the same "+ add"
would then simply hold more words.

## The design

Approach A with data 1, unless Danyel picks otherwise.

- **Data.** The generator writes each dictionary word's root back into `lexicon.json` as a column,
  by the rule above. The search groups words by root and language when it loads the dictionary.
  About 50 KB, as the dropped column was.
- **The list.** In the open row of a Hebrew term in forms mode, below the meanings: the other words
  sharing a root with any checked meaning, not counting the term's own meanings, most verses first.
  Absent when there are none. Each row: pointed form, part of speech, gloss, "+ add", verse count.
- **"+ add".** Appends a term written as the word's most common spelling (already in
  `lexicon.json`), in forms mode, narrowed to that one word when the spelling could be several.
  This goes through the existing term list, so the link already carries it.
- **About panel.** One line in the Controls table for "+ add".

## Not now

- The clicked-word menu (C), until A has been used.
- A derivations dictionary (3), until the gaps are seen to matter.
- Talmud search: its dictionary is not BHSA.

## As built

- The list is closed under a "Same root: N words" line until the reader opens it, because Danyel
  was worried about its length. It is short: 654 of the 1,040 families have two words, so most
  lists hold one other word, and one root lists at most nine. A spelling that could be several
  words lists the families of all its checked meanings together.
- A word already in the search shows "added" in place of "+ add"; with no colors left, "+ add" is
  disabled.
- Proper names sort with the other words, by verse count.
- No About panel line: its Controls table is shared by every site and lists none of the search
  row's own buttons.
- The rule joins words that share only a homograph mark: מֹלֶךְ Moloch and מלך "counsel" both carry
  BHSA's MLK=, so each lists the other.
