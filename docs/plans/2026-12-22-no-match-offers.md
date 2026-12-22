# A search that finds nothing offers a word that would

Status: proposed (#803).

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

3. **Places.** When Go to can read the words typed ("exodus 27"), offer to go there.

Names alone is the simplest version. Hebrew words answer the second group, and also catch names
that names alone misses (rivkah). Places is small, since Go to already reads them; it does not
know the names of the weekly portions.

## What it would offer

`npx tsx scripts/search/no-match-report.ts` tries 1 and 2 on the failed searches in #803.

| Typed | Name | Hebrew |
|---|---|---|
| Beersheba, Be'er sheva | Beer-sheba | באר + שבע for the second |
| rebecca | Rebekah | |
| rivkah | | רבקה |
| isac, issac | Isaac | |
| Bezalal | Bezalel | |
| asneth | Asenath | |
| avraham | Abraham | אברהם |
| hineni | Hanani (wrong) | הנני |
| morasha | Mareshah (wrong) | מורשה |
| tzaraat | | צרעת |
| tzadik | Zadok (wrong) | צדיק |
| tzohar | Zohar (wrong) | צחר, צהר, זהר |
| toshav | | תושב |
| vayigash, vayetze, pinchas | | ויגש, ויצא, פינחס |
| messiah | Massah, Maaseiah, Massa (wrong) | |
| maror | Marah, Mara (wrong) | |
| pork | Park (wrong) | |
| timshel, devil, hell, jesus, maccabee, homosexuality, intermarriage | | hell: חל (wrong) |

When both offer something, the Hebrew word goes first: it includes the right word in every such case here.

The rules were adjusted on these same words, so they will do somewhat worse on new ones. The time
to build the two lists in the browser is not measured; they are needed only once a search fails.

## Left out

Topic searches (homosexuality, intermarriage), and YHWH, which the translation prints as GOD.
