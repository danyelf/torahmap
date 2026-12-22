# Naming the prayers that close a service

Status: proposed (issue #785).

## Problem

On the liturgy map, the end of Yom Kippur's Ma'ariv is one section called Avinu Malkenu, and
Psalm 27 stands under Mourner's Kaddish. Two causes, both in `scripts/liturgy/build.py`:

- **A prayer's name lasts until Koren's next header.** Koren prints no header over Aleinu, Psalm 27,
  Ein Keloheinu, Adon Olam or Yigdal, so they take the name before them. This happens on all five
  days: Aleinu stands under Full Kaddish, Kiddush, Havdala or the Rabbis' Kaddish.
- **A section's name is Sefaria's.** Sefaria files the rest of the service after Avinu Malkenu under
  "Avinu Malkenu". Rosh Hashanah's Musaf has the same fault (Aleinu is in "Leader's Repetition for
  Musaf"), as does Yom Tov's (in "Musaf for Shabbat").

Mourner's Kaddish is also spelled with two different apostrophes.

## Design

![Yom Kippur Ma'ariv now and as proposed](images/2026-12-22-liturgy-closing-names/yom-kippur-maariv.png)

All in `build.py`; the page, the sentences and their ids do not change. The names take rows, so
squares move once.

1. **A small table of closing prayers, by opening words**, like `OPENERS`: Aleinu, Ein Keloheinu,
   Psalm 27, Adon Olam, Yigdal, Psalms 1–4. A piece that opens with one starts a prayer of that name.
   The table applies only once its section has reached a Kaddish other than Half Kaddish. Otherwise it
   would cut up the Musaf Amida of the High Holidays, which says Aleinu.
2. **A Kaddish ends at its last line** (עושה שלום). What follows starts a new prayer: named by the
   table, or with no name, as the psalm of the day after Aleinu on Shabbat.
3. **Three sections split at Full Kaddish**, with the ranges `DAYS` already allows, plus a name for
   the second half: Yom Kippur Ma'ariv, Rosh Hashanah Musaf and Yom Tov Musaf. The second half is
   "Conclusion of the Service", סיום התפילה, the name Sefaria gives the same prayers on a weekday.
4. **One apostrophe**: `title()` turns ’ into '.

Tests, on hand-made pieces: a closing prayer after a Kaddish gets its name; the same words before one
do not; a Kaddish's name stops at its last line; both apostrophes give one name.

## Approaches

- **Opening words** (recommended): six entries cover every day.
- **A table by Sefaria reference**: exact, and needs no Kaddish rule, but an entry for every
  place on every day, and it breaks if Sefaria renumbers.
- **Only end each Kaddish at its last line**: the least code. Nothing is misnamed, but Aleinu and
  Adon Olam have no name.

## Left out

- Psalm 24, said before Full Kaddish on the High Holidays: it stays in Avinu Malkenu on Yom Kippur and
  under Prayer For Sustenance on Rosh Hashanah. The table cannot name it without also renaming what
  follows it in other services.
- Yom Kippur's printed Mourner's Kaddish lacks its last line in Sefaria's text, so it is a square
  short.
- The weekday map is a Monday, but also shows the psalms of Tuesday, Wednesday and Thursday.
