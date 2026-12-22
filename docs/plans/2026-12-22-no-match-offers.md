# A search that finds nothing offers a word that would

Status: approved and built (#803).

## The problem

About 1 search in 5 on torahmap.org finds nothing, and the panel says only "No matching verses".
The largest groups are names spelled another way (Beersheba, rebecca, issac) and Hebrew words in
English letters (hineni, tzaraat, tzadik).

![Today](2026-12-22-no-match-offers/today.png)

## The change

Under "No matching verses", up to three words to try. Clicking one replaces the word typed. A
search that finds anything is left alone.

1. **Names.** A name in the translation that sounds like the word typed, by the rule Go to already
   uses for the books (`soundOfName`), and is spelled nearly the same.

   ![A name](2026-12-22-no-match-offers/name.png)

2. **Hebrew words.** Words of the text that, read aloud from their vowel points, sound like the
   word typed. The search then runs on the Hebrew word, in every form it takes.

   ![A Hebrew word](2026-12-22-no-match-offers/hebrew.png)

Names alone is the simplest version. Hebrew words answer the second group, and also catch names
that names alone misses (rivkah). Hebrew words go first: where both offer something, the Hebrew is
the right word in every case below.

## What it offers

`npx tsx scripts/search/no-match-report.ts` prints the offers for the failed searches in #803, or
for words given to it.

- Right: Beersheba, Be'er sheva, rebecca, rivkah, isac, issac, Bezalal, asneth, avraham, hineni,
  morasha, tzaraat, tzadik, toshav, vayigash, vayetze, pinchas.
- Wrong: Massah for messiah, Marah for maror, Park for pork, חל for hell.
- Nothing: shema yisrael, timshel, devil, jesus, maccabee, homosexuality, intermarriage, YHWH.

The rules were adjusted on these same words, so they do somewhat worse on new ones.

## Left out

- Places such as "exodus 27", and the portions by name: #827.
- Topics such as homosexuality: #829.
- YHWH, which the translation prints as GOD.
