# The liturgy map's daily psalm

Status: built (issue #808). #811 is to use the same mechanism.

## Problem

Each day of the week has its own psalm, and Koren prints them all. A day on the map should show one.

| Day           | Showed before                          | Shows    | Squares     |
| ------------- | -------------------------------------- | -------- | ----------- |
| Weekday       | Monday, Tuesday, Wednesday, Thursday   | Monday   | 1732 → 1619 |
| Rosh Hashanah | Sunday, which its first day never is   | Thursday | 3055 → 3070 |
| Yom Kippur    | Monday, Wednesday, Thursday            | Monday   | 6217 → 6164 |
| Yom Tov       | Shabbat, though the map's is a weekday | none     | 2165 → 2147 |
| Shabbat       | Shabbat                                | the same | 2226        |

Rosh Hashanah's first day can fall on a Thursday, and Yom Kippur on a Monday.

**Cause.** `scripts/liturgy/build.py` skipped a psalm when the English rubric beside it names another
day, but the English was paired with the wrong Hebrew. The pairing matches pieces by shape, and
`shape()` took "_Monday:_ Today is the second day…" for a bare instruction, when its Hebrew is text.

## Design

![The daily psalm on the four days that change, before and after](images/2026-12-27-liturgy-daily-psalm/before-after.png)

1. **A section in `DAYS` can list the pieces it leaves out**, numbered from 1 as in Sefaria's refs.
   `pairs()` drops them. It replaces the skipping by rubric.

   | Day           | Section                   | Left out    |
   | ------------- | ------------------------- | ----------- |
   | Weekday       | Weekdays/The Daily Psalm  | 2–5, 9–23   |
   | Rosh Hashanah | Shaharit/Daily Psalm      | 2–13, 17–22 |
   | Yom Kippur    | Shaharit/Daily Psalm      | 5–13        |
   | Yom Tov       | Shabbat/Musaf for Shabbat | 139–141     |

   The two machzorim share `MACHZOR_MORNING`, which has to take the psalm's entry from each.

2. **`shape()` calls a piece an instruction only when nothing follows the instruction.** Rosh
   Hashanah then gets the Mourner's Kaddish after its psalm, and Psalm 27 its name. It also corrects
   names elsewhere: Shabbat's Amida had "Patriarchs" over Divine Might, and Yom Tov's Amida had no
   English name.
3. **Psalm 104 (ברכי נפשי), said on Rosh Ḥodesh, is left out** with its Kaddish, as Danyel chose.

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

- **Yom Tov's own psalm.** Koren sends a weekday Yom Tov to the weekday's psalms. Danyel chose to
  show none.
- **The Mourner's Kaddish after Rosh Hashanah's Psalm 27.** Sefaria's Hebrew ends before it.
