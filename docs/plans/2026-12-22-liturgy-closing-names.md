# Naming the prayers that close a service

Status: built (issue #785).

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

In `build.py`, plus the page's layout (5 and 7); the sentences and their ids do not
change. The names take rows, so squares move once.

1. **A small table of closing prayers, by opening words**, like `OPENERS`: Aleinu, Ein Keloheinu,
   Psalm 27, Adon Olam, Yigdal, Psalms 1–4. A piece that opens with one starts a prayer of that name.
   The table applies only once its section has reached a Kaddish other than Half Kaddish. Otherwise it
   would cut up the Musaf Amida of the High Holidays, which says Aleinu. A seventh entry, with no
   name, keeps Rosh Hashanah's greetings (לשנה טובה) out of Yigdal. Friday night's במה מדליקין, which
   also has no header, is in the table too.
2. **A Kaddish ends at its last line** (עושה שלום). What follows starts a new prayer: named by the
   table, or with no name, as the psalm of the day after Aleinu on Shabbat.
3. **Three sections split at Full Kaddish**, with the ranges `DAYS` already allows, plus a name for
   the second half: Yom Kippur Ma'ariv, Rosh Hashanah Musaf and Yom Tov Musaf. The second half is
   "Conclusion of the Service", סיום התפילה, the name Sefaria gives the same prayers on a weekday.
4. **One apostrophe**: `title()` turns ’ into '.
5. **A blank row above a prayer with no name**, as above a named one (`layout.ts`). Without it what
   follows a Kaddish still looks like part of it.
6. **Psalm 24 on the High Holidays' evenings**, named by the rubric printed over it there ("the
   following psalm is said responsively"). Its opening words cannot name it: elsewhere it returns the
   Torah to the Ark, with more of that prayer after it. The prayer around it then resumes its name.

7. **A name takes the rows it needs, and stands at the foot of them** (`layout.ts`). The estimate of a
   name's width ran wide, so names like Mourner's Kaddish had an empty row under them.

Tests, on hand-made pieces: a closing prayer after a Kaddish gets its name; the same words before one
do not; a Kaddish's name stops at its last line; both apostrophes give one name.

## Approaches

- **Opening words** (recommended): a few entries cover every day.
- **A table by Sefaria reference**: exact, and needs no Kaddish rule, but an entry for every
  place on every day, and it breaks if Sefaria renumbers.
- **Only end each Kaddish at its last line**: the least code. Nothing is misnamed, but Aleinu and
  Adon Olam have no name.

## Left out

- Yom Kippur's printed Mourner's Kaddish lacks its last line in Sefaria's text, so it is a square
  short.
- The weekday map is a Monday, but also shows the psalms of Tuesday, Wednesday and Thursday.
