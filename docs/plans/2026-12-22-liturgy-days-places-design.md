# The liturgy's Days overlay: which days, and links to them

**Status:** Built, for #797.

## Why

The Days overlay colored each sentence by how many of the five days say it. It never said which five
days, or which of them say the sentence in front of you, and gave no way to go and see.

## Goals

- The overlay names the five days.
- Pointing at a square names the days that say it.
- Clicking a square lists its places on the other days, each a link that opens that day at that
  sentence.

## Non-goals

- Other places on the same day; that is the Repeats overlay's subject.
- Showing any of this with the Days overlay off.
- Matching sentences that differ by a word. Two are the same when their letters are, as now.

## Approaches

### The colors

- **A. By how many days**, as it was, with the five days listed above the legend.
- **B. By which days** (Danyel's choice).

The mockup of B named the weekday's commonest mixes and folded the rest into "Other mixes". Shabbat
was missing from it, which confused Danyel: only 30 weekday sentences are said on Shabbat and no
other day, against 162 for Yom Kippur. So the legend goes by day instead, and always lists every
one:

- only this day, in gray;
- "Also Shabbat", "Also Yom Kippur" and so on, for a sentence said on this day and one other. A
  day has the same color on every map, and is listed even where no sentence has it, as Rosh
  Hashanah on the weekday's map;
- every day but Weekday, left off the weekday's own map: on each of the other four it is most of
  the sentences said on three or four days;
- every day;
- other mixes. The popup names the days.

The colors were picked by a search for the set whose closest two, with the gray, are furthest
apart for readers with and without color blindness.

### The list

![The popup, pointed at and clicked](images/liturgy-days/popup.png)

- **1. A link per service** (Danyel's choice). A line per day. A day that says the sentence in one
  section names the service and section (about half the time); otherwise each service is a link to
  its first place there. At most seven links a line, so the list stays short.
- **2. A link per section.** Complete, but the first blessing of the Amida fills the popup and
  scrolls, and the longest list is 41 rows.

## Design

**The names** of the days come from `DAYS` in `days.ts`, so they match the map's title: Yom Tov,
where the issue says Festival.

**Pointing at a square** adds one line to the popup: "Said on Weekday, Yom Kippur", "Said only on
Weekday", or the five names.

**Clicking it** puts "Also said on" and the list in that line's place. A sentence said on one day
keeps its line. A sentence under three words is not counted, as now, and says nothing. A service
of one section is named without it: "Musaf", not "Musaf › Musaf for Shabbat".

**A link** opens the other day with the sentence pinned, and keeps the search, the overlay and the
zoom, so the same list is there to come back by. It is an ordinary link in the same tab, so Back
returns. It is `squareLink` in `dayLink.ts`, and made afresh as the reader reaches for it, since the
address changes as they search.

**On a phone** the popup is 200 px tall, and the list comes before the Hebrew. A long list pushes
the Hebrew below the fold, to be scrolled to:

![On a phone](images/liturgy-days/phone.png)

**The data.** `build.py` writes one new file for all five days, `public/data/liturgy/said.json`:

- `sections`: each day, service and section (their names, once each);
- `said`: for each different sentence, its first place in each section that says it, as a section's
  number and a square's id.

A square's `days` count is replaced by `said`, its sentence's number in that file, and the overlay
works out the colors, the names and the links from it. The file is about 280 KB, 40 KB compressed,
and loads only when the overlay is on, through the overlay's `data`. Two alternatives fit worse:
putting the places in each day's `structure.json` makes every reader download them before the
first frame, and working them out in the browser means loading all five days' texts, 3.2 MB.

**Tests:** the list for a sentence said in one section, in several services, on one day only, and
too short to count; that a link keeps the search, overlay and zoom and names the day and square;
that every place in the shipped file is a square of its day; and one browser test that follows a
link and lands on the pinned sentence.

## Tefillin on Shabbat

The Shabbat and Yom Tov maps included the Tefillin section, though tefillin are not worn on those
days. Koren prints the morning's opening once, under Weekdays, and `build.py` gave all three days
that whole list. `SHABBAT_MORNING` leaves the section out, which renumbers those days' Shacharit
squares. The Rosh Hashanah and Yom Kippur machzorim print no Tefillin section.

## The pictures

The popups above are mockups. `experiments/liturgy-days/see.mjs` draws the overlay as built, on
every day's map and in the popup.
