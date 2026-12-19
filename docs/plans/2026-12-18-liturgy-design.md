# The Tanakh in the Shabbat morning service

**Issue:** #762
**Date:** 2026-12-18
**Status:** Approved and built: the overlay, *heard up to*, the popup's lines and the story. Built on
#766's curved lines and arrowheads.

## Why

A friend asked: if I go to shul on Shabbat morning, which parts of the Tanakh will I hear on the
way through the service? So the subject is the Tanakh, not the service. The service gives the
order. Two pictures from the issue:

- a line bouncing from verse to verse as the service goes on: Numbers 24:5 (*Mah tovu*) to Psalm
  5:8 to Psalm 26:8, and on through the service;
- the verses heard so far lighting up, until the map shows how much of the Tanakh one service
  covers.

## What exists

- **References → Liturgy** already counts Sefaria's links from every liturgical work to each
  verse. That is a count across all the prayer books, and has no order and no service in it.
- **Sefaria's links export** is already downloaded for References
  (`data/overlays/commentary/sefaria-links/`). It links each line of *Siddur Ashkenaz* to the
  verses it quotes, numbered by line within each section. Shabbat Shacharit and Musaf have 87
  sections with links to the Tanakh. Ma Tovu's five lines link to Numbers 24:5, Psalms 5:8, 26:8,
  95:6 and 69:14, in that order. The psalms of Pesukei Dezimra link as whole ranges
  (Psalms 146:1-10, 136:1-26, ...).
- **Echoes** draws pointers between verses (`pointersFor` and `grownPointersFor` in the overlay
  contract, drawn by `packages/engine/src/pointers.ts`) and grows those of a pinned verse.
- **Stories** move the camera, set an overlay and its settings, and pin a verse at each stop.
- **Haftarah** already holds each week's Torah portion and haftarah.

## Approaches

1. **A Liturgy overlay, and a story that walks through it.** The overlay colors every
   verse the service quotes and draws a pointer from each quote to the next. The story pins
   quotes in order, so the pointers bounce, and a setting grays out everything after the stop,
   so the lit verses build up. Both pictures from the issue, from existing machinery: overlay
   contract, pointers, stories.
2. **A story only.** A Markdown story pinning one quoted verse per stop, over References →
   Liturgy. No new data or code, but every quote is written by hand, nothing lights up as the
   service goes, and there is no line from one quote to the next. Covers the bouncing poorly and
   the building-up not at all.
3. **The service as its own map**, the issue's "scarier" picture: the service's lines laid out as
   squares, like the Talmud map, with pointers into the Tanakh. Shows the service, which is not
   what the friend asked about, and means a new text app. Worth revisiting once 1 exists.

## The design

### Data

A generator, `scripts/overlays/liturgy/`, reads the links export already downloaded and Sefaria's
*Siddur Ashkenaz* text from the same export bucket (for the opening words of each line). It writes
`public/data/overlays/liturgy/shabbat-morning.json`: the service's lines in order, each with its
part of the service, its section name, its opening words in Hebrew, and the verses it quotes.

- **Hebrew only.** Daat's Hebrew is the one edition in the export with the whole Shabbat service;
  every English edition there leaves the Shabbat sections empty.
- **A psalm said whole is one line.** Where a section links one line to a whole chapter, its other
  links into that chapter are dropped: Sefaria links Psalm 34's first line to the whole psalm and
  its next eleven lines to single verses again.

- **Which sections:** Shacharit and Musaf LeShabbat, as said on an ordinary Shabbat. Left out:
  the Rosh Chodesh versions, Birkat Hachodesh, the Mi Sheberachs and Birkat Hagomel, and
  the prayers for the State of Israel, its soldiers and captives.
- **Which links:** every link from a kept line to a Tanakh verse, whatever its type: hand-made,
  Sefaria's automatic quotations, and the untyped ones the whole psalms carry. Whole ranges count;
  here a range means the whole psalm is said.
- **Not included:** the week's Torah reading and haftarah, Hallel, and every addition for a festival,
  Rosh Chodesh or a season (Psalm 130 between Rosh Hashanah and Yom Kippur, Psalm 27 in Elul).
  `scripts/overlays/liturgy/sections.txt` lists every section and marks those left out, and the
  single lines left out of a kept section (Yaaleh Veyavo, the festival lines of the Torah service).

### The overlay

- **Colors:** each quoted verse in the color of the part of the service where it is first heard,
  and within the part a little further along a short hue and lightness ramp the later its first
  line, so each part reads from here to there. Six parts, from Sefaria's own sections: Morning
  blessings, Pesukei Dezimra, Shema and its blessings, Amidah, Torah service, Musaf. Verses not in
  the service are gray. The legend lists the six parts.
- **Pointers:** from the last verse of each line to the first verse of the next line that quotes
  something, so a whole psalm is one hop, not a hop per verse. Pinning a verse grows its pointers
  in and out: where the service came from and where it goes next. At rest they are short stubs;
  whole lines at rest cross the map in a tangle. Grown, they curve as #766's do, and each hop is
  one line, from the line before to the line after, starting wide and growing out to an arrowhead.
  A section said as one block, such as the Akedah, is one line.
- **Panel:** like Echoes' list of parallel verses, for each line that quotes the focused verse,
  the line before, the line itself and the line after; a click travels there, so the reader can
  walk the service line by line.
- **Hover:** the popup lists where in the service the verse is heard, by section and opening
  words in Hebrew.
- **Setting, *heard up to*:** one of the six parts, or the whole service (the default). Verses
  first heard after it are gray. The story uses it to build up; a reader can use it too.

### The story

`packages/stories/markdown/shabbat-morning.md`, written by the generator: the service played
through, a stop for each line that quotes the Tanakh, as TextArc plays a text through. The stops sit
close together as a list, the one the map shows brighter, each washed in its line's color on the
map. Each names the prayer where it starts and the part of the service where that starts, gives
the verses the line quotes and twenty words of it in Hebrew, with the words it takes from them
marked, and pins its first verse. The hop that arrived at the line grows from the line before;
the hop before it stays, fainter, so the service bounces from verse to verse; the verse's hops
from other places it is heard are dimmed. A Play button steps through the stops every two
seconds. The camera holds the whole map throughout. Each stop sets *heard up to* to its own part,
so the colors fill in as the service goes. The last stop is the whole service.

An earlier version picked out a dozen moments, each with its own camera and words; it jumped about
too much, and read as an overview rather than the service.

## Goals and non-goals

- Goal: on finishing the story, a reader sees which verses one Shabbat morning brings them to, in
  the order they hear them.
- Not now: other services (weekday, Friday night, festivals) and other customs (Sefard, Edot
  HaMizrach). The data file is one service, so each is another file from the same generator.
- Not now: the service as its own map.
- Not the aim: checking Sefaria's automatic quotations line by line. Good enough is the bar; the
  builder spot-checks ten sections against a printed siddur and drops what is plainly wrong.

## Left to the builder

- How the generator maps Sefaria's section names onto the six parts; it prints any section it
  could not place.
- Where Liturgy sits in the overlay menu (last) and in the story menu (after Echoes).
- Tests: the data is valid (every verse exists, lines are in order); the pointers join
  consecutive lines; *heard up to* grays out later verses. A layout state for one pinned stop.
