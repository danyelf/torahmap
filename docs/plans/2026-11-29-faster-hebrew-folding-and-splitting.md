# Faster Hebrew folding and word splitting

**Issue:** #311
**Date:** 2026-11-29
**Status:** Approved 2026-11-29 (approach 1 only) and built.

## The problem today

Since #336 the map draws before any index exists, so these no longer delay the first frame. They
still run on the main thread in idle time just after load, and on a phone each one is a stretch of
several hundred milliseconds where a pan or a keystroke waits. Two plain functions do most of it:

- **Folding** (`normalizeHebrewForSearch`, `packages/hebrew/src/spelling.ts`), which turns a verse
  into the spelling search matches against: points and accents dropped, final letters made plain,
  maqaf and the other Hebrew separators made spaces. Search runs it over every verse as soon as
  the texts arrive. It walks the text a character at a time, with two table lookups per
  character, building the result with `+=`.
- **Word splitting** (`splitIntoWords`, `packages/hebrew/src/letters.ts`), which finds where each
  word starts and ends. Verse length runs it over every verse the first time its overlay is shown
  (through `wordsRead`), and the popup, echoes and the click-resolution report use it too. For
  each character it calls `isWordSeparator`, which runs the regular expression `/\s/`, reads a
  code point and checks two sets.

## Measured (Node 24, laptop, whole Tanakh, median of 7 warm runs)

| | Today | Rewritten | Same output on all 23,206 verses |
|---|---|---|---|
| Folding | ~150 ms | ~90 ms | yes |
| Word splitting | ~110 ms | ~20 ms | yes |

The rewrites: folding as one `replace` over a character class, with a small table for the
characters that change rather than vanish; splitting by testing character codes instead of
running a regular expression on each character. The scratch script was outside the repo; the
browser measurement with the CPU slowed 4× comes with the PR.

## Approaches

1. **Rewrite the two shared functions in place, same output.** Every caller gets faster: search's
   index, verse length, the popup, echoes. Nothing else changes. *Recommended.*
2. **Approach 1, plus word counts precomputed by the data generator** (`scripts/bundle-texts.ts`).
   Verse length would then do no splitting at all, but the count would be written in two places
   (generator and the word rule the popup uses), which must stay in step, for a saving of about
   20 ms once the split is fast. Not worth it.
3. **Build search's index in a Web Worker.** Takes it off the main thread entirely, but is a much
   larger change (moving the texts across, a second entry point) for what is ~90 ms after
   approach 1. Worth it only if the browser numbers after approach 1 still show a long block.

## The design (approach 1)

- `normalizeHebrewForSearch` becomes one `text.replace` with a character class for everything it
  drops or changes and a table for what each changed character becomes. The character class is
  built from the same constants `letters.ts` already names (the point range, the four separators,
  the grapheme joiner), so the rule is stated once.
- `isWordSeparator` (or a code-based version `splitIntoWords` uses) tests the character code
  directly: the Hebrew separators, hyphen and brackets by code, with `/\s/` kept only for
  characters outside ASCII and Hebrew, so the whitespace rule stays exactly JavaScript's.
- No change to what either returns. `generate-lexeme-index.py`, which mirrors the folding, is
  untouched.
- Tests: the existing tests of both functions stay and must pass unchanged. Proof of same output
  across the whole text is a one-off comparison run before the PR, reported in the PR, not a test.
- Verse length keeps calling `wordsRead`; it gets faster through the shared split.

## Left to the builder

- Whether `isWordSeparator` itself changes signature or `splitIntoWords` gets a private code-based
  check; the other callers (`onlySeparators`) decide.
- The browser measurement: headless Chrome, CPU slowed 4×, before and after, timing the search
  index build and verse length's first build.

## Not in this change

- `stripNikkud` and `mapStrippedToOriginal` have the same character-at-a-time shape but run per
  shown result, not over the whole text.
- #313 (drawing from the structure file alone) is separate.

## What building it found

- The two shin and sin keys of `PRESENTATION_FORM_MAP` were written as the plain letter followed by
  its dot (two characters), not as U+FB2A and U+FB2B, so search never folded them. No shipped file
  holds either character and the Python generator folds them itself, so nothing visible changed;
  the keys are now written as escapes, which the one-`replace` folding needs anyway.
- Headless Chrome, CPU slowed 4×, whole Tanakh, three fresh runs: folding ~520 → ~320 ms,
  splitting ~700 → ~45 ms.
