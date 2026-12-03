# Talmud whole-word search: prefixes in the order Hebrew and Aramaic stack them, plus six pairs found in the Talmud

**Issue:** #713
**Date:** 2026-12-02
**Status:** Built. Option A chosen, with the pairs below let through and ה refused after ב, כ, ל.

## The problem

In the Talmud, a whole-word search for יפה ("beautiful") finds לְכִיפָּה, "to the dome", 20 times.

The Talmud's whole-word mode lets a word carry the letters Hebrew and Aramaic attach in front of
one: ו "and", ש and ד "that", ב "in", כ "like", ל "to", מ "from", ה "the". Today any run of those
eight letters in any order counts (`phraseRanges` in `packages/hebrew/src/language.ts`, turned on
by `hebrew({ prefixes: 'דולבכשמה' })` in `apps/talmud/src/search.ts`). So לכיפה reads as
ל + כ + יפה, though no word is written "to like beautiful". The Tanakh does not use prefixes here
(its dictionary separates them), so only the Talmud is affected.

## The order prefixes stack in

The letters stack only in a fixed order:

- ו comes first, if at all.
- ב, כ, ל and מ ("in, like, to, from") are not followed by another of themselves, except the
  pairs מב, מל, מכ, בכ, כב and כל that directions and measures use (מבחוץ, מלמעלה, בכזית, כלאחר). They may be followed by ש or ד ("that"): כשהוא "when
  he", מדרבי "from what Rabbi…", and Aramaic לכדתניא "for what is taught", where ל and כ lead
  into ד. Each may also be the last prefix: מכאן, ממקום, ומבית.
- ש or ד comes once at most: one "that" never follows another, so ששיפה is not ש + ש + יפה and
  דשמואל is not ד + ש + מואל. It may be followed by ב, כ, ל, מ or ה: שבתורה "that is in the Torah", דכתיב "as it is
  written".
- ה "the" comes last. After ב, כ and ל the written text drops it (בבית, not בהבית), so it follows
  only ו, ש, ד, מ, or stands alone.

As a pattern over the run of letters in front of the word: `ו?(?:[בלמ]?כ?[שד])?(?:מ[בכל]|בכ|כ[בל]|[בכלמ]|מ?ה)?`.

## Measured on the Talmud text

Every way of splitting a word in the Talmud into a run of two or more prefix letters and a
remainder that also occurs on its own (at least 5 times), counted over the whole text by
`scripts/search/prefix-order-report.ts`:

| Rule | Splits allowed |
| --- | --- |
| Today: any run | 202,977 |
| A: the order above | 107,123 |
| B: one letter, plus ו in front | 35,445 |

The splits A drops are nearly all wrong readings: למאן read as ל + מ + אן, בהמה ("animal") as
ב + ה + מה, כולה ("all of it") as כ + ו + לה. The ones it keeps are the stacks the Talmud really
writes: כשהוא, כדרב, מדרבי, ושבתורה, לכדתניא, לכשיצא.

For יפה, A drops לכיפה (20), במיפה (3) and כמיפה (1), and keeps יפה, היפה, שיפה,
ויפה, ביפה, מיפה, דיפה. For הוא it keeps כשהוא, וכשהוא and מההוא, and drops לההוא (147) and
בההוא (56), which are "to that one" and "in that one", spelled with ההוא. It also keeps בכיפה (3), since the pairs below let בכ through.

## Words A loses

Does A refuse anything the Talmud really writes? Every split A
refuses, grouped by its run of prefix letters and read by hand (`scripts/search/prefix-order-report.ts`
prints them; give it a pattern to try another rule).

**Lone מ, now fixed.** The first version of the pattern let מ lead only into ש, ד or ה, so it
refused מ standing alone: מכאן (798 times), מכל (519), ממאי (266), מבית (299), ממקום (211), ומבית.
The table above counted only runs of two or more letters, which is why it missed this. The
pattern now lets מ be the last prefix, like ב, כ and ל.

**ה after ב, כ, ל.** Refused by design: לההוא (147), בההוא (56), בההיא (90). These are "to/in that
one", where the word itself is ההוא or ההיא; a search for ההוא still finds them, a search for הוא
does not.

This refuses only ה as a prefix. A word that itself starts with ה is still found after ב, כ or
ל: a search for הלכה finds בהלכה (30) and כהלכה (5), and ההוא finds לההוא. Allowing ה after
ב, כ, ל would let הוא find לההוא and בההוא (about 290), at the cost of about 5,000 wrong readings: בהמה "animal" as ב + ה + מה (1,092), להלן "below" as ל + ה + לן (521), בהדי "with"
as ב + ה + די (316).

**Decided: refuse ה after ב, כ, ל.**

**Two of ב, כ, ל, מ together.** The rule says these do not stack, but a few phrases do, nearly all
directions and measures:

| Run | Real stacks | Refused wrong readings, for comparison |
| --- | --- | --- |
| מב | מבחוץ 189, מבפנים 181, מבעוד 105 | מברך 322 (as מב + רך), מבטל 95 |
| מל | מלמעלה 123, מלמטה 107, מלפני 54, מלפניך 35, מלפניו 27 | מלמד 451, מלוה 209 |
| מכ | מכזית 41, מכביצה 25, מכשיעור 16 | מכשיר 186, מכפר 186 |
| בכ | בכזית 68, בכביצה 12, בככותבת 10 | בכלי 385 (as בכ + לי) |
| כב | כבמוחזק 24, כבחוץ 17 | כבשים 136 |
| כל | כלאחר 36, כלפנים 27, כלמטה 24, כלחוץ 17, כלמעלה 15 | כלים 329, כלפי 122 |

About 1,200 real occurrences against about 7,700 wrong readings in the same runs; letting these
runs through would make a search for ים find כלים and רך find מברך. 

**Decided: let them through.** The pattern above allows these six pairs as the last prefixes, so
a search for חוץ finds מבחוץ, and ים finds כלים.

Nothing else turned up: the other refused runs (במ, למ, בב, לב, בל, כמ, ממ, לו, הו, כו, הב, הכ
and so on) are words that begin with those letters, such as במקום read as במ + קום or לומר as
לו + מר.

## Options

**A. Prefixes in the order Hebrew and Aramaic stack them (recommended).** The search checks the run of
letters between the start of the written word and the typed word against the pattern above.
Fixes לכיפה and the whole class of false stacks, keeps the real stacks except the few under "Words A loses". One rule in
`packages/hebrew/src/language.ts`.

**B. One prefix letter, plus ו.** Simplest to state. Also fixes לכיפה, but loses real stacks:
a search for רב no longer finds כדרב "as Rav says", nor הוא in כשהוא "when he". About a
third of what A keeps.

**C. Read the vowel points.** The displayed text is pointed: לְכִיפָּה has a hiriq under the כ, which
the prefix כְּ would not. This would also settle single-letter cases A cannot (below). But search
reads an unpointed copy of the text; matching on points means a second, larger search file and
rules for every vowel a prefix can take. Far more work for the cases that remain.

## What stays

A single prefix letter is still ambiguous without a dictionary: כיפה ("dome", 14 times) still
matches יפה as כ + יפה "like the beautiful", and דכיפה likewise. No rule over letters alone can
tell these apart; only C or a Talmud dictionary could. Decided: leave it.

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
  gains "in the order Hebrew and Aramaic stack them, plus six pairs found in the Talmud".
