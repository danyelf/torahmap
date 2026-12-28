# Liturgy search: say which other days have the phrase

**Status:** proposed, for #825. Nothing is built.

## The problem

The liturgy map shows one day, and its search looks only there. Someone on Shabbat who searches a
phrase is not told that Rosh Hashanah and Yom Kippur say it too. When Shabbat doesn't say it, the
panel answers "No matching sentences", as if it were nowhere.

## The proposal

One line under the count gives the number of matching sentences on each of the other four days.

![The line, for a phrase said every day and for one only Yom Kippur has (mockup)](2026-12-27-search-other-days/line.png)

- **Each day is a link** that opens that day with the same search. It is the link the day list
  already makes (`dayLink`), so the overlay is kept, and the map there moves to its first match.
- **The number is the one that day's own panel shows** when the reader arrives.
- **All four days always show, in the same order.** A day without the phrase has a gray 0 and no link.
- **With several words**, the number counts sentences with any of them, as the panel's own count does.
- **With nothing to search on**, or until the other days' texts are in, there is no line. A day whose
  text fails to load is left out, not shown as 0.

On a phone:

![The line on a phone (mockup)](2026-12-27-search-other-days/phone.png)

Not included: coloring anything by the other days, or matching spellings that search does not match
today (the text has ונתנה תקף, so a search for ונתנה תוקף finds nothing on any day).

## Approaches: where to say it

- **A. A line under the count (recommended).** It is there without asking, including when today has
  no match.
- **B. Numbers in the day list.** Tidy, but only seen by a reader who opens the list.
- **C. The other days' sentences in the results.** It shows the words themselves, but many are the
  same sentences again: אבינו מלכנו has 1 result on Shabbat and 338 on the other days. A click on
  some rows would move the map, and on others would leave the page.

![B and C (mockups; C lists at most four sentences for two of the days)](2026-12-27-search-other-days/others.png)

A does not rule out B or C later.

## Approaches: where the texts come from

The page holds one day's text. Either way below, the shell downloads the rest last, after everything
the map itself needs, on every visit, whether or not the reader searches.

| | Extra download, compressed | What it takes |
|---|---|---|
| **1. The other days' `texts.json` (recommended)** | 371 KB on Yom Kippur to 517 KB on Weekday | nothing new: the files exist |
| 2. One new file: each different sentence once, with its count on each day | 196 KB | a new file from `build.py`, to keep in step with the texts |

The Weekday's own data is about 140 KB today. If that much extra is too heavy for a phone, choose 2:
the reader sees the same thing.

`said.json`, which the Days overlay uses, can't answer this. It says where a whole sentence is
repeated, not where a phrase turns up inside a different one.

## How it is built (with 1)

- **`apps/liturgy/src/search.ts`** names the other days' `texts.json` as optional files. It counts
  each day with the search's own matching (`resultsOf` in `packages/search`), so the numbers agree.
- **`packages/search/src/termSearch.ts`** takes one optional function from a text, which returns what
  to draw under the count. Only the liturgy gives one; the other maps' panels stay as they are.
- **A text landing late must not disturb the reader.** Today new data redraws the results from the
  top. When only another day's text has landed, the line is redrawn and the results keep their place.
  This day's index is kept, not built again.

Speed, on a Mac: preparing all five days takes about 75 ms, once. Counting all five then took 1 to
15 ms a phrase, with one at 54 ms. A phone will be slower, and I have not measured one.

## Tests

- The number for each day equals what that day's own search finds, for one word, several words and
  whole-word matching.
- A day without the phrase has no link; a day whose text is missing is left out.
- A link keeps the search and its matching modes, and names the day.
- Another day's text landing leaves the results scrolled where they were.
- One browser test searches on Shabbat, follows a link, and finds the same number there.

The numbers here come from [measure.ts](2026-12-27-search-other-days/measure.ts), the pictures from
[mockups.ts](2026-12-27-search-other-days/mockups.ts).
