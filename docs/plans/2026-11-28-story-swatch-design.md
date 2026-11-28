# A coloured square in story text

**Issue:** #381
**Date:** 2026-11-28
**Status:** Built (approach 2). Every square has a faint ring; `tour.md` and `job.md` use it.

## The problem

A story explains what the map's colours mean, but can only name them: "Jacob's name, in violet,
appears more often" (`tour.md`), "Short verses are in purple, longer in orange" (`job.md`). The
names drift from the map — the verse-length palette actually runs from dark purple to yellow, not
orange — and a reader has to translate a word back into a colour. A small square in the very colour
the map uses teaches the encoding by showing it.

## Goals

- An author writes a token in the Markdown, and the reader sees a letter-sized square in the
  colour the map shows for that thing at that stop.
- The token names *what* is coloured, never a colour value, so the square cannot drift from the map.
- A token naming nothing the stop colours fails `test/story-file.test.ts` instead of drawing grey.

Not a goal: a square that changes as the map cross-fades between stops. The square shows its stop's
colour, fixed.

## Where the colours already are

Every tool on the map — the search and each overlay — already pairs its colours with names in one
place: its `summary(settings, data)` (`packages/shell/src/overlays/types.ts`), which the map's
corner legend draws (`panelSummary.ts`). Search gives each term with its colour; trop gives labelled
steps; verse-length and commentary give a gradient strip with words for its two ends
(`short`/`long`, `few`/`many`). Reading the square's colour from `summary` says each colour once:
the legend and the story can't disagree.

A search term's colour depends only on the stop's term list (`colorIndex` comes from the term's
first letter and the terms before it, `packages/search/src/terms.ts`), so it needs no data file.
Overlay summaries mostly need their data (commentary's and verse-length's scales are built from it).

## The token

`{■ name}` — braces, the square, a name. The square in the source makes the intent plain when
reading the raw Markdown; braces appear nowhere else in the stories. The token draws only the
square; the author writes the words around it, so the name the token looks up (`יעקב`) and the
name the reader reads (`Jacob`) can differ.

![Mockup: a search term's square, an overlay end's square, and the failing check](images/2026-11-28-story-swatch/mockup.png)

*Mockup, colours approximate. A: search terms in `tour.md`. B: verse-length's two ends in `job.md`;
its low end is dark purple and nearly vanishes on the dark column, so the square gets a faint ring.
C: the check that fails when a stop doesn't show the name.*

## Approaches

1. **Search terms only.** `{■ יעקב}` looks the word up among the stop's search terms. Needs no
   data, so the square is drawn with the text. Covers `tour.md` and `jerusalem.md`; can't show
   `job.md`'s purple and orange, or the haftarah's red-to-blue.
2. **Any name the stop's summary gives** *(recommended)*. The same lookup, over every name in the
   stop's summary: search terms, trop's step labels, and a strip's two end words (`{■ short}` is the
   colour at the strip's low end). Covers every colour a story names today except haftarah's
   weeks, which have no names in its summary. Costs two things: the strip in `OverlaySummary`
   must carry its two end colours, not only a CSS gradient; and an overlay's square can only be
   coloured once that stop's data is loaded, so the square fills in when the stop's tools are
   ready.
3. **By position in the stop's legend** (`{■ 2}`). Rejected: a position means nothing in the
   source, and adding a term reshuffles it.

Approach 2 is approach 1 plus the strip's end colours and waiting for data, so it can be built in
that order.

## The design (approach 2)

- **Parsing** (`packages/stories`): the parser leaves `{■ name}` in the stop's text; a small
  function lists a stop's tokens, for the renderer and the test.
- **Resolving** (`packages/shell`): one function takes a stop's tools — the search and the overlay
  with their settings from the stop's link and their data — and returns a map from name to colour,
  read from each tool's `summary`. Search terms by their text, trop steps by label, strip ends by
  their words. The renderer and the test both call it.
- **Drawing** (`storyPanel.ts`): each token becomes `<i class="story-swatch">`, sized in `em` so it
  matches the letters, with a faint ring so a dark colour still reads. Its colour is set when the
  stop's tools are ready; until then it is an empty outline.
- **Checking** (`test/story-file.test.ts`): for every stop, every token's name must resolve. The
  test loads overlay data the way it already does for haftarah readings.
- **Colour-blind palette:** the map has none today. The square reads from the same `summary` as the
  map, so if one is added, the square follows it with no extra work.

## Left to the builder

- Matching a search term: by the term as written in the stop (`יעקב`), trimmed.
- Whether a token's square should also show a hover title naming the thing.
- Updating `tour.md` and `job.md` to use the token where they name a colour today.
