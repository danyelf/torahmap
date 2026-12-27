# The liturgy map's daily psalm

Status: proposed (issue #808). Shares its mechanism with #811.

## Problem

Each day of the week has its own psalm, and Koren prints them all. A day on the map should show one.

| Day           | Shows now                                | Should show        | Squares     |
| ------------- | ---------------------------------------- | ------------------ | ----------- |
| Weekday       | Monday, Tuesday, Wednesday, Thursday     | Monday             | 1732 → 1662 |
| Rosh Hashanah | Sunday, which its first day never is     | Monday             | 3055 → 3068 |
| Yom Kippur    | Monday, Wednesday, Thursday              | Monday             | 6217 → 6164 |
| Yom Tov       | Shabbat, though the map's is a weekday   | none (see below)   | 2165 → 2147 |
| Shabbat       | Shabbat                                  | the same           | 2226        |

Monday is a day both Rosh Hashanah and Yom Kippur can fall on.

**Cause.** `scripts/liturgy/build.py` skips a psalm when the English rubric beside it names another
day, but the English is paired with the wrong Hebrew. The pairing matches pieces by shape, and
`shape()` takes "_Monday:_ Today is the second day…" for a bare instruction, when its Hebrew is text.

## Design

![The weekday's and Rosh Hashanah's daily psalm, now and as proposed](images/2026-12-27-liturgy-daily-psalm/before-after.png)

The pictures and counts are from a throwaway version of this design.

1. **A section in `DAYS` can list the pieces it leaves out**, numbered from 1 as in Sefaria's refs.
   `pairs()` drops them. `OTHER_DAYS` and the skipping in `prayers()` go.

   | Day           | Section                   | Left out  |
   | ------------- | ------------------------- | --------- |
   | Weekday       | Weekdays/The Daily Psalm  | 2–5, 9–20 |
   | Rosh Hashanah | Shaharit/Daily Psalm      | 2–4, 8–22 |
   | Yom Kippur    | Shaharit/Daily Psalm      | 5–13      |
   | Yom Tov       | Shabbat/Musaf for Shabbat | 139–141   |

   The two machzorim share `MACHZOR_MORNING`, which has to take the psalm's entry from each.

2. **`shape()` calls a piece an instruction only when nothing follows the instruction.** Rosh
   Hashanah then gets the Mourner's Kaddish after its psalm, and Psalm 27 its name. It also corrects
   names elsewhere: Shabbat's Amida has "Patriarchs" over Divine Might, and Yom Tov's Amida has no
   English name.
3. **Psalm 104 (ברכי נפשי), said on Rosh Ḥodesh, stays and gets its name**, by a line in `UNHEADED`.
   The map keeps other prayers said only on occasion, such as Psalm 27. Now it has no name and runs
   on from Thursday's psalm.

Later squares in these services are renumbered, so links to them change. The Tanakh map's Liturgy
overlay changes too, since its counts are made from the same data.

Tests, on hand-made pieces: a left-out piece is not in the section, and the pieces around it keep
their refs; an instruction followed by text pairs with Hebrew text.

## Approaches

- **List what is left out** (recommended). Exact, visible in `DAYS`, and #811 needs it anyway. The
  numbers would need checking if Sefaria renumbers its pieces.
- **Skip by the Hebrew line** that opens each psalm (היום יום שלישי בשבת). Gives the same squares and
  survives renumbering, but is a second mechanism, for these psalms only.
- **Only fix `shape()`.** Not enough: the rubrics are then paired with text, where the skipping does
  not look, and every day's psalm shows.

## Left out

- **Yom Tov's own psalm.** Koren sends a weekday Yom Tov to the weekday's psalms, so Monday's could be
  added to its Musaf.
- **The Mourner's Kaddish after Rosh Hashanah's Psalm 27.** Sefaria's Hebrew ends before it.
