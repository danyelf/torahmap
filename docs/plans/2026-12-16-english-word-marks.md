# Marking the English words a Hebrew word is translated by

**Issue:** #752
**Date:** 2026-12-16
**Status:** Proposed, waiting for Danyel. The defaults below are my picks; the questions are on PR
Board.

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

**Look.** A translated word gets the same mark as a word that matched (my pick; the question is on
the board). The reader only needs to see which words correspond; a second style would need a
legend line.

**Where it lives.** The alignment is Tanakh data, read by a function in `apps/tanakh` that turns
Hebrew word indexes into English character ranges and back. Echoes and the Tanakh search's
`highlightItemText` call it for the other language. The shell does not change.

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

## Questions for Danyel

1. Data source: Claude aligns the RJPS (approach 1), the BSB's alignment, or dictionary matching?
2. The run costs real money, about $40–80 with Sonnet 5.5 after a Genesis pilot. Is that fine, or
   should it be Opus (about twice as much) or Haiku (a tenth, likely less accurate)?
3. Translated words: the same mark as a matched word, or a lighter one?
