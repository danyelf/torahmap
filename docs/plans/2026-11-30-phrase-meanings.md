# A Hebrew phrase matched by meanings, word by word

**Issue:** #701
**Date:** 2026-11-30
**Status:** Built, awaiting review.

## Problem

A phrase is often spelled more than one way. אלה תולדות, "these are the generations", appears in
13 verses with four spellings of the second word (תולדות, תולדת, תלדות, תלדת). A single word already
finds every spelling, because meanings mode searches the dictionary word behind it. A phrase could
not: meanings mode took only a phrase the dictionary lists whole, such as the name בית אל, and
everything else was matched letter for letter as whole words.

## Design

A Hebrew phrase the dictionary does not list whole is matched in meanings mode when the dictionary
knows every one of its words. A verse matches where those words stand next to each other in the
order typed, each being any of its own dictionary words. Only word breaks may come between them
(space, maqaf, paseq), so a section marker breaks the phrase.

- Each word keeps every meaning. A phrase shows no checkboxes: the words beside it already narrow
  a word with many meanings, such as אלה.
- A phrase with a word the dictionary does not know, or a single letter, falls back to whole-word
  matching, as every phrase did before. That includes a phrase whose last word is still being
  typed.
- A phrase the dictionary lists whole (בית אל) is matched as that one dictionary word, as before.
- The verses come from the dictionary first (those holding every word), and only those are read to
  check that the words stand together, so a common phrase costs a few milliseconds.

The search finds more than before: ויאמר יהוה now also finds אמר יהוה, every form of "say" followed
by the divine name.

## What could be added

- Checkboxes per word, to narrow one word of a phrase to some of its meanings.
- Keeping meanings while the last word is half typed, as a single word does.
