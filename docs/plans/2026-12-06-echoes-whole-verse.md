# Echoes: a verse repeated whole is an echo

**Issue:** #727
**Date:** 2026-12-06
**Status:** Design, waiting on Danyel.

## The problem

The issue names two misses in Numbers 7.

1. **Numbers 7:26 looked like no echo.** Its whole text, כף אחת עשרה זהב מלאה קטרת, is six
   words, and the same six words are 7:14, 7:20 and nine more verses. On main and on the live
   site, at the default of 5 words, 7:26 *is* an echo: the file pairs it with all eleven at 6
   words, and pinning it lists "Parallel verses (11)". The matching has paired these verses in
   every version since Echoes began, letter for letter or by dictionary word. The pairing goes
   only when the slider is at 7 or more, because the verse has no seven words to share. So my
   reading is that the slider was above 6. (If it was at 5 or 6, something else is wrong and I
   need to know where it was seen.)
2. **Numbers 7:40 is no echo at 5 words.** Its whole text, שעיר עזים אחד לחטאת "one goat for a
   purgation offering", is four words. It is repeated in eleven more verses of the chapter and
   sits inside Leviticus 23:19, Numbers 15:24 and 28:15, but four words can never reach a
   five-word threshold.

Both are the same miss: **a verse shorter than the slider can never be an echo, however exactly
it is repeated.**

## The design

Two verses echo when they share N words in a row, **or when one of them, three words or longer,
appears whole in the other.** The slider still sets N; a whole verse counts at every setting.

## What the measurements say

On the shipped data, dictionary words, from a scratch sweep (to be kept beside the generator as a
report).

| | Verses with an echo now | Added by the whole-verse rule |
|---|---|---|
| 5 words (default) | 6,003 | 76 |
| 8 words | 1,817 | 526 |

At 5 words the additions are the short formulas the issue asks for:

- the goat line of Numbers 7, twelve times, and inside Leviticus 23:19, Numbers 15:24, 28:15;
- Psalm headings: למנצח מזמור לדוד in nine psalms, and inside Psalm 65:1; "for the leader, of the
  sons of Korah, a psalm" in three;
- Job's speakers: "and Job answered and said" nine times, Eliphaz, Bildad and Zophar each two or
  three;
- short lists retold: Genesis 25:14 inside 1 Chronicles 1:30, Exodus 1:2 inside Genesis 35:23,
  Exodus 25:38 inside its retelling 37:23, David's sons in 2 Samuel 5:16 / 1 Chronicles 3:8.

At 8 words most of the 526 are five- to seven-word verses repeated whole, the biggest group being
the seventy copies of "וידבר יהוה אל משה לאמר" (and the LORD spoke to Moses, saying).

No two-word verse is repeated anywhere, so a floor of 2 would add nothing over 3. One word is a
single word, never a phrase.

## Approaches

**A. A whole verse inside another counts, at every setting (recommended).** The threshold for a
pair is the slider or the shorter verse's length, whichever is less, if that verse is three words
or more and appears whole in the other. Catches both misses, and the goat line meets the festival
offerings in Leviticus and Numbers 28.

**B. Only identical verses.** Two verses with the same text count. Narrower (53 verses added at 5
words instead of 76): it keeps the Psalm headings and Job's speakers but loses the goat in
Numbers 28, the lists in Chronicles and the Tabernacle retelling. Nothing it adds is wrong, but
what A adds over it is the same kind of echo.

**C. Lower the slider to 3.** Reaches 7:40, but every three-word phrase anywhere becomes an echo,
not just whole verses. The issue asks for full sentences, not shorter phrases.

**A or B only below the default.** Keeping the slider strict above 5 (so 8 still means only
long phrases) would leave miss 1 standing whenever the slider is above 6, which is the case the
issue opens with.

## How it is built (approach A)

**Data.** `echoesAnywhere` (`scripts/overlays/echoes/echoes.ts`) also pairs each verse of 3 to
MAX_WORDS − 1 words with every verse holding all of it in a row. `echoes.json` keeps its shape;
such a pair stores its shared words as a negative number (−4 for the goat line), meaning "this
many, and the whole of one verse". A pair that also shares a longer run than the whole verse is
impossible, so the sign never hides a length.

**Matching.** `echoesAt` (`apps/tanakh/src/overlays/echoes/data.ts`) keeps a pair when its words
reach the setting or it is a whole-verse pair. The color, the list, the hover count and the
pointers all read `echoesAt`, so they follow.

**Runs.** `echoRun` uses the true length, ignoring the sign, so a one-step run onto a short
whole verse is still dropped below SINGLE_STEP_WORDS. Leviticus 7:38 does not grow a fan out of
8:1 at slider 8 any more than at 5.

**Marks.** `sharedStretches` marks a run of min(N, the shorter verse's length) when the shorter
one is held whole, so the goat line is marked in Numbers 28:15 and all of 7:40 is marked.

**Text.** The slider's label becomes "Shared phrase: at least N words in a row, or a whole verse".

**Tests.** Unit tests in `echoes.test.ts` for a short verse inside a longer one, an identical
short pair, a two-word verse that does not count, and the whole-verse pair kept at a setting above
its length. The report goes beside the generator.

## Questions for Danyel

1. When 7:26 looked like no echo, was the slider at 7 or more?
2. A whole verse at every setting (526 more verses at 8, including the seventy "spoke to Moses"
   verses), or only up to 5?
3. A whole verse inside a longer one, or identical verses only?
4. Floor of 3 words (keeps the Psalm headings and Job's "answered and said"), or 4?

## Not now

- Stored passages, reordered verses and a spelling toggle, as in the dictionary-words design.
