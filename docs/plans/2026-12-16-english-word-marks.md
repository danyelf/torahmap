# Marking the English words a Hebrew word is translated by

**Issue:** #752
**Date:** 2026-12-16
**Status:** Built. Danyel chose approach 1, with a dimmer mark for a translated word and no legend
line for it, and asked for a test of Haiku against Sonnet on about 100 verses, on the subscription
rather than paid quota.

## The question

When the search or Echoes marks Hebrew words in a verse, the English below the verse is not
marked, so a reader who doesn't read Hebrew can't tell which English words those are. The other way
round, an English search marks "Adam’s" but not the Hebrew word it translates, so the reader never
learns that "Adam" is אָדָם, the word that also gives "humankind" and, through אֲדָמָה, the soil.
The issue asks for both directions, and for Echoes: "וַיְדַבֵּר יְהוָה אֶל־מֹשֶׁה לֵּאמֹר" should
mark "GOD spoke to Moses, saying".

![Three verse panels: English search marks the Hebrew; Hebrew search marks the English; Echoes marks the English](images/2026-12-16-english-word-marks/mockup.png)

_Mockup, drawn from the real verses. 1: English search for "Adam" marks the first אָדָם and leaves
the second, which the English calls "humankind". 2: a Hebrew search for אדם marks both and the two
English words they become. 3: Echoes marks the shared phrase in both languages._

## What exists

- The English is the RJPS (THE JPS TANAKH: Gender-Sensitive Edition) from Sefaria, one plain string
  per verse in `public/data/all-texts.json`. It translates loosely: Genesis 2:7 renders עָפָר
  מִן־הָאֲדָמָה as "the soil’s humus" and וַיִּפַּח as "blowing".
- Both tools already mark the English row. `packages/shell/src/sidebar.ts` (`marked`) asks the
  overlay and the search for marks in each language and merges them. Echoes returns nothing for
  English (`apps/tanakh/src/overlays/echoes.ts`, `highlightItemText`), and the search marks only
  the language a term is typed in.
- Nothing in the repository pairs a Hebrew word with English words. BHSA's `gloss` in
  `lexicon.json` is one dictionary gloss per word ("human, mankind"), not the wording of the RJPS.
- Hebrew marks are counted in printed words (the text split at spaces and maqaf): Echoes as
  stretches of word indexes, the meanings search through `verse-morphology.json`.

So the drawing is already in place. What is missing is data: for each verse, which English words
each Hebrew word becomes.

## Approaches

1. **Align the RJPS once, with Claude, and ship the result** (recommended). A script in
   `scripts/` sends each chapter, its Hebrew split into printed words and its English split into
   words, both numbered, and asks for the English word numbers of each Hebrew word (none for את and
   other untranslated words; several Hebrew words may share English words). The output is one data
   file, regenerated only when the English edition changes. It fits the English readers actually
   see, handles loose wording and idiom, and costs one run: about 23,000 verses, 310,000 Hebrew
   words, so roughly 15M tokens in and 5M out. With Sonnet 5.5 through the Batch API (half price)
   that is about $40, perhaps $80 with its thinking; a pilot on Genesis first measures the real
   cost and the error rate before the full run.
2. **Use the Berean Standard Bible's published alignment.** The BSB is public domain and, as I
   recall, its translators publish tables that tie each Hebrew word to its English words. That is a
   human alignment at no cost, but it aligns the BSB, not the RJPS. Using it means showing a
   Christian translation in place of (or beside) the JPS, which changes what the map is. Mapping
   the BSB's alignment onto the RJPS through word matching would bring back most of approach 1's
   difficulty with none of its accuracy. I have not downloaded the tables.
3. **Match at display time with a dictionary.** For each marked Hebrew word, mark English words in
   the verse that appear in a list of its renderings (BHSA's gloss plus collected forms). No new
   per-verse data, but it misses the RJPS's free wording ("soil’s humus" for עפר מן האדמה), can't
   tell which of two "God"s goes with which אֱלֹהִים, and needs the list of renderings, which only
   an alignment gives. It would look right on Exodus 6:10 and wrong on much of the poetry.

## Design (approach 1)

**Data.** `public/data/english-alignment.json`: for each verse, for each printed Hebrew word in
order, the indexes of the English words it becomes. English words are the RJPS string split at
spaces; the marks trim punctuation at their ends. A test checks the shipped file against
`all-texts.json`: every verse has one entry per printed Hebrew word and every English index exists
in that verse. Estimated 2–3 MB, about 0.5 MB compressed. It is loaded the first time a marked verse
is shown, as `verse-morphology.json` is.

**Behavior.**

- A Hebrew search term (any mode) marks, in its color, the English words its Hebrew hits become.
- An English search term marks, in its color, every Hebrew word aligned to the English words it
  hit. Searching "Adam" in Genesis 5:1 marks the first אָדָם only, since the second is "humankind".
- Echoes marks the English words of each shared stretch, joining marked words next to each other
  into one mark, as it does in Hebrew.
- Where both tools mark the same English letters, the search's mark wins, as in Hebrew today.
- Which verses are found does not change, nor does anything on the map. Only the verse text in the
  panel gains marks.

**Look.** A translated word gets the matched word's mark at half the strength, in the same color.
Echoes uses the fainter mark it already had. No legend line: the reader typed the word, and sees
its color.

**Where it lives.** The alignment is Tanakh data, read by a function in `apps/tanakh` that turns
Hebrew word indexes into English character ranges and back. Echoes and the Tanakh search's
`highlightItemText` call it for the other language. The shell does not change.

## The pilot: which model

100 verses (1,284 Hebrew words) over narrative, law, poetry, prophecy and the Aramaic of Daniel and
Ezra, four verses to a question. Only content words count: whether "of" goes with "land" or with
"Egypt" is a matter of taste. Where the models gave different content words, an Opus session judged
each case against the Hebrew without seeing whose answer was whose, accepting more than one where
more than one is defensible. Where they all agreed, it read about 250 words and found none wrong.

| Model | Wrong or missing | List price, 100 verses |
| --- | --- | --- |
| Haiku 5.5 | 14 (1.1%) | $0.08 |
| Haiku 5.5, high effort | 11 (0.9%) | $0.11 |
| Sonnet 5.5 | 70 (5.5%) | $0.40 |
| Sonnet 5.5, high effort | 16 (1.2%) | $0.50 |
| Opus 5.5, high effort | 0 | $0.92 |

Haiku thinks before it answers by default and Sonnet did not, which is most of the gap between
them. Haiku at its default effort aligned the whole Tanakh first. Opus's zero flatters it, since the judge
was also Opus.

## The full run, checked

After the full Haiku run, 100 more verses (1,398 Hebrew words) the pilot did not use, drawn at
random (seed 1) and weighted toward poetry and the Aramaic of Daniel and Ezra. With only one answer
to look at, a judge read every Hebrew word's content words against the Hebrew, without being told
which model aligned them. The reports, with every error, are in `scripts/alignment/spotcheck/`.

Haiku did well on narrative and law and worse on poetry, prophecy and Aramaic, its errors bunched
where the English is freest (Isaiah 18:2 and Jeremiah 30:13–15, where one misplaced phrase shifts
its neighbours). So Opus at high effort aligned those three kinds again, 2,803 passages for $108 at
list price, and the shipped file takes Opus's answer where there is one. Kinds go by book
(`scripts/alignment/kinds.ts`): Deuteronomy 32's poem counts as law, and Daniel's Hebrew chapters
as prophecy.

Sonnet at high effort judged both, since Opus judging Opus would flatter it:

| Kind | Haiku | Shipped (Opus for poetry, prophecy, Aramaic) |
| --- | --- | --- |
| Narrative | 7 of 260 (2.7%) | 6 of 260 (2.3%) |
| Law | 5 of 221 (2.3%) | 3 of 221 (1.4%) |
| Poetry | 10 of 199 (5.0%) | 7 of 199 (3.5%) |
| Prophecy | 14 of 235 (6.0%) | 0 of 235 (0.0%) |
| Aramaic | 16 of 483 (3.3%) | 5 of 483 (1.0%) |
| All | 52 of 1,398 (3.7%) | 21 of 1,398 (1.5%) |

Narrative and law were not aligned again, so their change is the judge disagreeing with itself
between runs, a measure of its noise. Many remaining errors are idioms rendered by one English word
("day by day" as "daily", בֶּן אָדָם as "mortals"), where the judge wants the word shared by both
Hebrew words. An Opus judge on the Haiku answers found 41 (2.9%); its report is beside the others.

## Non-goals

- The Talmud and the AI Act. The Talmud's English mixes translation and commentary; it would need
  its own alignment.
- Searching English to find Hebrew verses, or the reverse. The issue asks for marks, not for new
  hits.
- Showing a word-by-word gloss (an interlinear). The panel keeps its two rows.

## What the builder decides

- The prompt, the batch size and how a malformed answer is retried; the script keeps the raw
  answers under `~/data/torahmap/` so a rerun of the conversion costs nothing.
- How the pilot is checked: I propose hand-checking 100 verses spread over narrative, law, poetry,
  prophecy and the Aramaic of Daniel and Ezra, and reporting the share of Hebrew words aligned
  wrongly, before the full run. The check is a report beside the script, not a test.
- The exact file layout, chosen for size.
