# Text a liturgy map's day says only sometimes

**Status:** the data is built for all five days (#808 and #811, which began as two designs, and
#873); the map does not show its marks yet.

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
   days can fall on a Monday. The three holidays have Shabbat's too, by rule 5.
4. **Psalm 27 is kept.** It is said for seven weeks, from Elul through Shemini Atzeret.
5. **Yom Tov, Rosh Hashanah and Yom Kippur show both of their versions,** on Shabbat and not on
   Shabbat. The data says which is which. The night after Yom Kippur goes with the day: what it adds
   as Shabbat ends is marked as Shabbat's.
6. **Different each week: a block.** The Torah reading.
7. **Rosh Hashanah is its first day,** which never begins on a Saturday night, so what is said only
   then is left out.

## The lists

`scripts/liturgy/service.csv` says when each paragraph is said, in its `when` column, following the
instructions Koren prints. `DAYS` in `scripts/liturgy/build.py` lists the occasions each day says and
those it marks. A marked square has a `when` in `structure.json`.

What they leave in, unmarked:

- Text that differs by place or custom: the lines said in Israel, "some say".
- Words inside a sentence, and pieces that mix two occasions, since a square is a sentence.

## What stays imperfect

Repeats on the three holidays counts both versions, though no one day says both.
