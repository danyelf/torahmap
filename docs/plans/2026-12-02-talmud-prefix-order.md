# Talmud whole-word search: prefixes in the order the language allows

**Issue:** #713
**Date:** 2026-12-02
**Status:** Design, waiting on Danyel. Recommends option A.

## The problem

In the Talmud, a whole-word search for יפה ("beautiful") finds לְכִיפָּה, "to the dome", 20 times.

The Talmud's whole-word mode lets a word carry the letters Hebrew and Aramaic attach in front of
one: ו "and", ש and ד "that", ב "in", כ "like", ל "to", מ "from", ה "the". Today any run of those
eight letters in any order counts (`phraseRanges` in `packages/hebrew/src/language.ts`, turned on
by `hebrew({ prefixes: 'דולבכשמה' })` in `apps/talmud/src/search.ts`). So לכיפה reads as
ל + כ + יפה, though no word is written "to like beautiful". The Tanakh does not use prefixes here
(its dictionary separates them), so only the Talmud is affected.

## What the language allows

The letters stack only in a fixed order:

- ו comes first, if at all.
- ב, כ, ל and מ ("in, like, to, from") are not followed by another of themselves. They may be
  followed by ש or ד ("that"): כשהוא "when he", מדרבי "from what Rabbi…", and Aramaic לכדתניא "for
  what is taught", where ל and כ lead into ד.
- ש and ד may be followed by ב, כ, ל, מ or ה: שבתורה "that is in the Torah", דכתיב "as it is
  written".
- ה "the" comes last. After ב, כ and ל the written text drops it (בבית, not בהבית), so it follows
  only ו, ש, ד, מ, or stands alone.

As a pattern over the run of letters in front of the word: `ו?(?:[בלמ]?כ?[שד])*(?:[בכל]|מ?ה)?`.

## Measured on the Talmud text

Every way of splitting a word in the Talmud into a run of two or more prefix letters and a
remainder that also occurs on its own (at least 5 times), counted over the whole text:

| Rule | Splits allowed |
| --- | --- |
| Today: any run | 206,557 |
| A: the order above | 78,620 |
| B: one letter, plus ו in front | 35,878 |

The splits A drops are nearly all wrong readings: למאן read as ל + מ + אן, בהמה ("animal") as
ב + ה + מה, כולה ("all of it") as כ + ו + לה. The ones it keeps are the stacks the Talmud really
writes: כשהוא, כדרב, מדרבי, ושבתורה, לכדתניא, לכשיצא.

For יפה, A drops לכיפה (20), בכיפה (3), במיפה (3), מיפה (2) and כמיפה (1), and keeps יפה, היפה,
שיפה, ויפה, ביפה, ששיפה, דיפה. For הוא it keeps כשהוא, וכשהוא and מההוא, and drops לההוא (147) and
בההוא (56), which are "to that one" and "in that one", spelled with ההוא.

## Options

**A. Prefixes in the order the language allows (recommended).** The search checks the run of
letters between the start of the written word and the typed word against the pattern above.
Fixes לכיפה and the whole class of false stacks, keeps every real stack I found. One rule in
`packages/hebrew/src/language.ts`.

**B. One prefix letter, plus ו.** Simplest to state. Also fixes לכיפה, but loses real stacks:
a search for רב no longer finds כדרב "as Rav says", nor הוא in כשהוא "when he". Less than half
of what A keeps.

**C. Read the vowel points.** The displayed text is pointed: לְכִיפָּה has a hiriq under the כ, which
the prefix כְּ would not. This would also settle single-letter cases A cannot (below). But search
reads an unpointed copy of the text; matching on points means a second, larger search file and
rules for every vowel a prefix can take. Far more work for the cases that remain.

## What stays

A single prefix letter is still ambiguous without a dictionary: כיפה ("dome", 14 times) still
matches יפה as כ + יפה "like the beautiful", and דכיפה likewise. No rule over letters alone can
tell these apart; only C or a Talmud dictionary could.

## The change, under A

- `hebrew()` keeps a `prefixes` option, but it turns on the language's rule rather than listing
  letters, since the order belongs to Hebrew and Aramaic, not to the Talmud. The pattern lives once,
  in `packages/hebrew/src/language.ts`.
- In `phraseRanges`, a whole first word may start earlier than the typed word only where the
  letters between are a run the pattern allows and the letter before them ends a word. The mark
  still covers the whole written word.
- Unit tests in `packages/hebrew/test/language.test.ts`: לכיפה is not יפה; כשהוא, מדרבי and
  לכדתניא still match; the existing stacked-prefix test keeps passing.
- The line in `docs/plans/2026-10-15-talmud-search-design.md` that says "the letters … in front"
  gains "in the order the language allows".
