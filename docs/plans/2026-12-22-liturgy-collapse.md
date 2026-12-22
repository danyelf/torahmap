# Collapsing the liturgy map's miscellany

**Status:** Built.

## Problem

After the Torah reading, Koren prints a run of short prayers that are alternatives, or said only
when there is occasion: seven Mi Sheberachs, then the prayers for the American and Canadian
governments and armies, the State of Israel, its soldiers, and captives. They are few squares, but
each brings its own name, so on Shabbat they stretch the reading of the Torah over three columns.

| Day           | Prayers | Their squares | Squares in the day |
| ------------- | ------- | ------------- | ------------------ |
| Shabbat       | 14      | 64            | 2,258              |
| Yom Tov       | 14      | 64            | 2,197              |
| Rosh Hashanah | 10      | 56            | 3,055              |
| Yom Kippur    | 10      | 54            | 6,217              |

The weekday has none of them.

## The list

`scripts/liturgy/collapse.json` holds two groups, Mi Sheberach and Prayers for the State, and the
prayers in each. A prayer's `starts` name its first piece of text in each book, so one entry covers
every day that says it.

## Design

A group is one name over a row of squares for each of its prayers. Every square is still a sentence,
and none is left out. On Shabbat the reading of the Torah and the prayers after it take two columns.

![Shabbat's reading of the Torah, before and after](images/2026-12-22-liturgy-collapse/built.png)

`collapse` in `scripts/liturgy/build.py` works on a service's sections once they are split into
prayers; the page does not change, only the data.

- A section of only a group takes the group's name, so that "Prayer for the Welfare of the
  Government" does not stand over "Prayers for the State". Neighboring sections of the same group are
  one.
- The build stops if a prayer in the list is not in the books.

The prayers' own names, such as "For a sick man", are no longer on the map.

Rejected: one real prayer, or a dark block like the Torah reading's, standing for each whole group.

## Not in this design: texts for other days

Text that a day's map should not hold at all is in issues of its own: Yom Tov's Hoshanot, offerings
and Kedushas for other days and services (#811), and the weekday's psalms of Tuesday to Thursday
(#808).
