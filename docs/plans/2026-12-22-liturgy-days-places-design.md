# The liturgy's Days overlay: which days, and links to them

**Status:** Proposed, for #797.

## Why

The Days overlay colors each sentence by how many of the five days say it. It never says which five
days, or which of them say the sentence in front of you, and there is no way to go and see.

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

![The two legends](images/liturgy-days/legend.png)

- **A. By how many days** (recommended). The colors stay as they are, and the line above the legend
  lists the days. Which days say one sentence is in its popup.
- **B. By which days.** On the weekday map: only Weekday, also Yom Kippur, also Rosh Hashanah and
  Yom Kippur, every day, other mixes. The map itself then shows that most weekday sentences said on
  two days share the other with Yom Kippur (162 of 194), which A shows only square by square. But each day has
  12 to 15 different mixes, so each needs its own legend and an "other" color, and the same color
  means something else once the reader changes days.

### The list

![The popup, pointed at and clicked](images/liturgy-days/popup.png)

- **1. A link per service** (recommended). A line per day. A day that says the sentence in one
  section names the service and section (about half the time); otherwise each service is a link to
  its first place there. At most seven links a line, so the list stays short.
- **2. A link per section.** Complete, but the first blessing of the Amida fills the popup and
  scrolls, and the longest list is 41 rows.

## Design

**The line above the legend:** "On how many of the five days each sentence is said: Weekday,
Shabbat, Yom Tov, Rosh Hashanah, Yom Kippur." The names come from `DAYS` in `days.ts`, so they
match the map's title: Yom Tov, where the issue says Festival.

**Pointing at a square** adds one line to the popup: "Said on Weekday, Yom Kippur", "Said only on
Weekday", or the five names.

**Clicking it** puts "Also said on" and the list in that line's place. A sentence said on one day
keeps its line. A sentence under three words is not counted, as now, and says nothing. A service
of one section is named without it: "Musaf", not "Musaf › Musaf for Shabbat".

**A link** opens the other day with the sentence pinned, and keeps the search, the overlay and the
zoom, so the same list is there to come back by. It is an ordinary link in the same tab, so Back
returns. It is built on `dayLink` in `dayPicker.ts`, and made afresh as the reader reaches for it, since the
address changes as they search.

**On a phone** the popup is 200 px tall, and the list comes before the Hebrew. A long list pushes
the Hebrew below the fold, to be scrolled to:

![On a phone](images/liturgy-days/phone.png)

**The data.** `build.py` writes one new file for all five days, `public/data/liturgy/said.json`:

- `sections`: each day, service and section (151 of them);
- `said`: for each different sentence, its first place in each section that says it, as a section's
  number and a square's id.

A square's `days` count is replaced by `said`, its sentence's number in that file, and the overlay
works out the count, the names and the links from it. The file is about 270 KB, 40 KB compressed,
and loads only when the overlay is on, through the overlay's `data`. Two alternatives fit worse:
putting the places in each day's `structure.json` makes every reader download them before the
first frame, and working them out in the browser means loading all five days' texts, 3.2 MB.

**Tests:** the list for a sentence said in one section, in several services, on one day only, and
too short to count; that a link keeps the search, overlay and zoom and names the day and square;
that every place in the shipped file is a square of its day; and one browser test that follows a
link and lands on the pinned sentence.

## Found on the way: tefillin on Shabbat

The Shabbat and Yom Tov maps include the Tefillin section, because all three days share one list of
opening sections (`SIDDUR_MORNING` in `build.py`), though tefillin are not worn on Shabbat or Yom
Tov. The new list would say it outright: "Also said on Shabbat: Shacharit › Tefillin". Taking it
out renumbers those days' Shacharit squares, so it is better as its own change, before this one.

## The pictures

`experiments/liturgy-days/mock.mjs` drew them on the real map with the real data; the legends, the
colors of B and the popup's lines are swapped in by the script.
