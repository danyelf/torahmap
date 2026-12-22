# Collapsing the liturgy map's miscellany

**Status:** Proposed. The list is written; nothing reads it yet.

## Problem

After the Torah reading, Koren prints a run of short prayers that are alternatives, or said only
when there is occasion: seven Mi Sheberachs, then the prayers for the American and Canadian
governments and armies, the State of Israel, its soldiers, and captives. They are few squares, but
each brings its own name, so on Shabbat they stretch the reading of the Torah over three columns.

| Day           | Prayers | Squares | Squares after | Of the whole day |
| ------------- | ------- | ------- | ------------- | ---------------- |
| Shabbat       | 14      | 64      | 6             | 2,258 → 2,200    |
| Yom Tov       | 14      | 64      | 6             | 2,197 → 2,139    |
| Rosh Hashanah | 10      | 56      | 6             | 3,055 → 3,005    |
| Yom Kippur    | 10      | 54      | 6             | 6,217 → 6,169    |

The weekday has none of them.

![Now, and the two ways to collapse](images/2026-12-22-liturgy-collapse/options.png)

## The list

`scripts/liturgy/collapse.json` holds two groups, Mi Sheberach and Prayers for the State. Each
prayer has `"keep": true` or `false`, and that is all there is to edit. A prayer's `pieces` say where
it is in each book, so one edit covers every day that says it. (The issue asked for a list by day
with square ids. The same prayers recur on four days, and the ids shift once anything is collapsed.)

The first guess keeps the prayer for an oleh and the one for the American government.

- One prayer kept: it takes the group's name.
- Several kept: each keeps its own name.
- None kept: the group is not on the map.

## Approaches

- **A. One prayer stands for its group (recommended).** Its squares are real sentences, which can be
  read, searched and colored by the overlays. The page does not change, only the data. The text shown
  under "Prayers for the State" is the American one.
- **B. A dark block, as for the Torah reading.** It favors no one prayer, but needs a new kind of
  square with its own popup, and hides text we have.

In both, search no longer finds what was left out, such as the prayer for the sick.

## Design (A)

In `scripts/liturgy/build.py`:

- Read the list, and drop the pieces of every prayer not kept before a section is split into prayers.
- Give a group's only kept prayer the group's name, in Hebrew and English.
- Leave out a section with nothing left in it. One left with only a group takes the group's name, so
  that "Prayer for the Welfare of the Government" does not stand over "Prayers for the State".
- Stop with an error if a listed piece is not in the book.

Repeats and Days are counted from what is left. Later squares in Shacharit get new ids, so an old
link to one opens another sentence.

Tests: a dropped prayer is gone and its neighbors stay; a lone kept prayer takes the group's name; two
kept prayers keep theirs; an emptied section is gone; a wrong piece stops the build.

## Not in this design: texts for other days

The larger miscellany is text that a day's map should not hold at all:

| Map     | Text                                                                       | Squares |
| ------- | -------------------------------------------------------------------------- | ------- |
| Yom Tov | Five of the six Hoshanot, of which one is said each day                    | 115     |
| Yom Tov | Musaf's offerings for Pesach, Shavuot and the later days of Sukkot         | 33      |
| Yom Tov | The Kedushas of other services: two at Ma'ariv, one at Shacharit and Minha | 38      |
| Yom Tov | Musaf's Kedusha for Hol HaMo'ed                                            | 9       |
| Weekday | The psalms of Tuesday, Wednesday and Thursday, with a Kaddish after each   | 113     |

That is 9% of Yom Tov and 7% of the weekday. These have a right answer, not a choice of which to keep,
and belong in `DAYS`, which already names the pieces each day says. The weekday's psalms are a bug: the
map is meant to have Monday's only. I recommend an issue of their own.
