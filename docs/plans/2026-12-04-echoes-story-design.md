# A story about Echoes

**Issue:** #720
**Date:** 2026-12-04
**Status:** Approved 2026-12-05 and built. Built differently: the map drew no pointers during a story, so it now draws them once the story rests on a stop; a camera names whole books or verses, not chapters. Danyel then rewrote the stops by hand; `packages/stories/markdown/echoes.md` holds the current ones, not the table below.

## Why

Echoes (#670, #700) colors each verse by how far away the farthest verse is that shares a phrase
with it. It is the newest overlay and the hardest to read cold: the four colors mean distances,
and the interesting part (the pointers and the marked words) only shows when a verse is pinned. A
story can pin verses one after another, so it shows the overlay working without the reader
having to know where to hover.

## Goals

- A reader who finishes the story can read the Echoes legend: what each of the four colors means
  and what gray means.
- Each stop pins a parallel a reader may already know, so the pointers grow and the panel marks
  the shared words.
- It is written the way the other stories are: one Markdown file in `packages/stories/markdown/`,
  stops in the existing format, no new kinds of stop.

Not goals: explaining how the echoes are found (dictionary words, the run of parallels), or
teaching the compare view, which a story cannot drive (it pins, it cannot hover a row of the list).

## Approaches

1. **Walk the legend, nearest to farthest (recommended).** Open on the whole map, then one or two
   stops for each color: same chapter, same book, same section, another section. Ends on the
   setting for how many words. The order teaches the legend, and each color gets a real example.
2. **Walk by kind of echo**: formulas, then laws told twice, then books that retell other books,
   then prophets quoting each other. More of an argument about the Bible, but the colors jump
   around, so the reader learns the legend late or not at all.
3. **One case in depth**: Chronicles retelling Samuel and Kings, stop after stop. Strong single
   picture, but it shows only one of the four colors.

I picked 1: the story's job is to make the overlay readable, and approach 2's examples all still
appear, in the order of the colors.

## The stops

Every echo below is checked against the shipped `echoes.json` at the default of 5 words; the
number in brackets is the longest phrase the two verses share. Wording is a first draft; the
English quotes follow the JPS translation the other stories use.

| # | Camera | Pin | Echoes there | Draft text |
|---|---|---|---|---|
| 1 | everything | – | – | Verses that share a phrase of five words or more with another verse, colored by how far away the farthest one is. Gray verses share none. |
| 2 | Genesis 1, zoom 2 | Gen 1:5 | 1:8, 1:13, 1:19, 1:23, 1:31 [5] | {■ Same chapter}: *And there was evening and there was morning*, once for each day. |
| 3 | Numbers 7 | Num 7:19 | the other eleven chiefs' offerings [10] | Twelve chiefs bring the same gift, told twelve times in the same words. |
| 4 | Exodus 25 | Ex 25:10 | Ex 37:1 [10] | {■ Same book}: the ark is commanded in Exodus 25 and built in Exodus 37, in the same words. |
| 5 | Psalms 14 | Ps 14:2 | Ps 53:3 [10] | Psalms 14 and 53 are the same psalm, twice. |
| 6 | Exodus 20 | Ex 20:13 | Deut 5:17 [10] | {■ Same section of the Tanakh}: the Ten Commandments, in Exodus and again in Deuteronomy. |
| 7 | Exodus 6 | Ex 6:10 | 69 verses in Exodus, Leviticus and Numbers [5] | Some echoes are formulas. *The LORD spoke to Moses, saying* opens 70 verses. |
| 8 | Isaiah 2 | Isa 2:4 | Micah 4:3 [10] | *They shall beat their swords into plowshares*, in Isaiah and in Micah. |
| 9 | Ketuvim | – | – | {■ Another section}: Chronicles retells Samuel and Kings. |
| 10 | II Chronicles 34 | II Chr 34:1 | II Kings 22:1 [10], and the run of verses after it | Josiah's reign, in Kings and again in Chronicles. The fainter lines are the verses that follow. |
| 11 | II Samuel 22 | II Sam 22:3 | Ps 18:3 [7] | David's song of deliverance is also Psalm 18. |
| 12 | Jonah 4 | Jonah 4:2 | Joel 2:13 [7], Neh 9:17 [6], Jonah 1:14 [5] | *Gracious and compassionate, slow to anger, abounding in kindness* travels from book to book. |
| 13 | everything, `words: 8` | – | – | At eight words, only the long parallels are left. |

Stop 7 (the formula) draws a fan of 69 lines, and is the one stop that shows a
stock phrase rather than a parallel passage. Stop 12 would ideally start from Exodus 34:6, the verse those books quote, but at 5
words the shipped data links Exodus 34:6 only to Psalm 86:15 (8 words); Jonah 4:2 shows the
phrase spreading better.

## Colored squares need one small change

The legend's squares for the four distances are not reachable from a story today. A story's
`{■ name}` square reads its color from the overlay's `summary` (`packages/shell/src/scrollytelling/swatches.ts`),
and Echoes' summary gives four colors with no names (`apps/tanakh/src/overlays/echoes.ts:369`), so
`{■ Same chapter}` would fail `test/story-file.test.ts`.

My pick: give Echoes' summary its four names through a field the story reads but the one-line
panel summary does not draw, so the panel looks as it does now and the names come from
`DISTANCE_STEPS`, the same place the legend reads them. The alternatives are to use the existing
`steps` field, which would print all four names in the one-line panel summary (too long for it),
or to write the story without squares and name the colors in words, which the square was built
to replace.

## Where it goes in the menu

Stories without an `order` sort by file name after the tour, so `echoes.md` would come second,
before the Haftarah Cycle. My pick: leave it there; it is the newest overlay and short.

## Left to the builder

- Exact cameras and zooms, picked by running the story and looking.
- Final wording, within the text rules in AGENTS.md.
- A layout test state for one pinned stop, and the share cards `npm run shots` redraws.

## Answers from Danyel (2026-12-05)

1. Squares in the story: a names field the panel does not draw.
2. Keep the formula stop, Exodus 6:10.
3. End on the 8-word setting.
4. Second in the menu, after the tour.
