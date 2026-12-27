# Text a liturgy map's day says only sometimes

Status: proposed (issue #808), after Danyel found the first version haphazard. What is built on this
branch, one psalm a day picked by hand, changes under either option.

## Problem

Koren prints one text for many dates, with instructions saying when each part is said. The map has
no one rule for those parts:

| Text                                                    | What the map does with it             |
| ------------------------------------------------------- | ------------------------------------- |
| Tefillin, on Shabbat                                    | Left out: never said                  |
| The Torah reading, different each week                  | A solid block in its place            |
| Mi Sheberachs, prayers for the state                    | All kept, run together under one name |
| Hanukkah, Purim, Rosh Hodesh, fast days, the Ten Days   | All kept, unmarked                    |
| Shabbat's and a weekday's text on the two High Holidays | Both kept, unmarked                   |
| The daily psalm, on this branch                         | One a day, or none, picked by hand    |
| Yom Tov on Shabbat, as #811 proposes                    | Both kept, Shabbat's marked           |

So this branch drops Tuesday's psalm from the weekday because the map is a Monday, but keeps
Hanukkah. It drops Rosh Hodesh's psalm, but keeps Rosh Hodesh's paragraph in each Amida. Rosh
Hashanah is a Thursday for its psalm, and both a weekday and Shabbat for everything else.

#811 starts from the other end: Yom Tov is a kind of day, which may fall on Shabbat, and the map
shows and marks what is said only then.

## Options

![The weekday's Shacharit on this branch, as one date, and as a kind of day](images/2026-12-27-liturgy-daily-psalm/options.png)

### Option 1: a map is one date

An ordinary Monday, an ordinary Shabbat, a first day of Sukkot on a Thursday. Whatever that date does
not say goes, and nothing needs a mark.

- Each map is exactly one day's prayers, and Repeats is right.
- The weekday loses 197 more squares than on this branch, such as Hanukkah, Purim, Avinu Malkenu and
  Psalm 27. The weekday's map and search would not have them.
- It goes against #811, where Danyel wants Shabbat's text shown on Yom Tov.

### Option 2: a map is a kind of day (recommended)

One rule, which #811's proposal already follows for Shabbat:

1. **Never said on this kind of day: left out.** Shabbat's offering on a weekday; Pesach's on Sukkot.
2. **Said on some of these days: kept and marked,** and the popup says when: "on Tuesday", "on
   Hanukkah", "on Shabbat".
3. **Different each week: a block.** The Torah reading, as now.

The daily psalm then needs no picking. Each day has the psalms of the weekdays it can fall on:

| Day                     | Psalms                                             |
| ----------------------- | -------------------------------------------------- |
| Weekday                 | Sunday to Friday, and Psalm 104 for Rosh Hodesh    |
| Shabbat                 | Shabbat                                            |
| Rosh Hashanah, day 1    | Monday, Tuesday, Thursday, Shabbat                 |
| Yom Kippur              | Monday, Wednesday, Thursday, Shabbat               |
| Yom Tov, day 1 of Sukkot | Monday, Tuesday, Thursday, Shabbat                |

Koren's Yom Kippur mahzor prints exactly those four. For a weekday Yom Tov, Koren sends the reader to
the weekday's psalms, so the build would have to bring them in.

What it costs:

- 465 of the weekday's 1,770 squares are marked, and no one day says them all.
- Repeats counts them together. Each psalm brings its Mourner's Kaddish, so the Kaddish looks said
  more often than it is.
- The weekday, Shabbat and the High Holidays need lists of their own. Words inside a sentence stay
  unmarked, as do pieces that mix the two.

### Not proposed: a block for the daily psalm, like the Torah reading

It avoids the choice, but takes the psalm out of the search and the quotes, and Hanukkah's and
Shabbat's text would still need a rule.

## Building option 2

- A section keeps its `out` list for rule 1, and gains one `when` list, giving each condition its
  pieces. #811 plans two lists, `shabbat` and `weekday`; `when` would cover both.
- A square carries its condition, for the popup and the mark.
- The mark is being designed on #811, where Danyel suggested circles or tilted squares for Shabbat.
- This branch's fix to `shape()` stays under either option: it puts names over the right prayers.

The counts come from a trial build of the weekday, with lists made by hand from Koren's instructions.
They need a second reading before they are built.
