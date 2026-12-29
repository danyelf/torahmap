# Text a liturgy map's day says only sometimes

**Status:** built for the weekday, Shabbat and Yom Tov (#808 and #811, which began as two designs).
Rosh Hashanah and Yom Kippur have only their daily psalm chosen; what they say only on Shabbat is
next.

## Problem

Koren prints one text for many dates, with instructions saying when each part is said. The map
showed all of it alike: four daily psalms on the weekday, Pesach's offerings on Sukkot, and on Yom
Tov both what is said when it falls on Shabbat and what is said when it does not.

## The rule: a map is an ordinary day of its kind

A map follows the flow of one service. Yom Tov is the first day of Sukkot.

1. **Part of the ordinary week: kept.** Tahanun, with what Mondays and Thursdays add to it.
2. **Said only on a holiday, a fast or Rosh Hodesh: left out.** Hanukkah, Purim, the days between
   Rosh Hashanah and Yom Kippur, fast days (with Avinu Malkenu), Ya'aleh VeYavo. The rest of what
   those days add, such as Hallel, was never on the map.
3. **One daily psalm.** Shabbat's on Shabbat, and Monday's on the other four maps: each of those
   days can fall on a Monday. Yom Tov has Shabbat's too, by rule 5.
4. **Psalm 27 is kept.** It is said for seven weeks, from Elul through Shemini Atzeret.
5. **Yom Tov shows both of its versions,** on Shabbat and not on Shabbat. The data says which
   is which, and the map marks them.
6. **Different each week: a block.** The Torah reading.

The popup says when Monday's psalm, Psalm 27 and the Monday and Thursday part of Tahanun are said.
They have no mark on the map.

## The marks

| Said                       | Shape   | Color with no overlay |
| -------------------------- | ------- | --------------------- |
| On Yom Tov, on Shabbat     | Slanted | Gold                  |
| On Yom Tov, not on Shabbat | Square  | Blue                  |
| Shabbat's own map          | Slanted | Gray                  |

An overlay gives its own colors, and gray where it has none; the slant stays. Danyel chose the
slant, the gray and the second color, from these:

![Circles, tilted squares, diamonds and slanted squares](images/2026-12-27-liturgy-said-only-sometimes/shapes.png)

A diamond for every other occasion was built and dropped: it looked wrong, and with the narrow
occasions gone there is little left for it to mark.

**Small squares.** Slants are drawn from 3 device pixels a side. Below that, at zoom 0.25 and 0.22
on screens of density 1.5 and 2, they are plain squares. Above it, dense blocks of slants are as
even in brightness as the same blocks of squares.

## The lists

`scripts/liturgy/service.csv` says when each paragraph is said, in its `when` column, following the
instructions Koren prints. `DAYS` in `scripts/liturgy/build.py` lists the occasions each day says and
those it marks. A marked square has a `when` in `structure.json`.

What they leave in, unmarked:

- Text that differs by place or custom: the lines said in Israel, "some say".
- Words inside a sentence, and pieces that mix two occasions, since a square is a sentence.

## What stays imperfect

Repeats on Yom Tov counts both versions, though no one day says both.
