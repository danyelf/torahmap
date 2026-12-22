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

A color for each other day, with more for the larger mixes, makes seven or eight on a map and a
different list in each legend: too many, Danyel found. The choices below have at most five. In each,
a color means the same on every map, and the popup names the days.

- **A. Three colors:** only this day, every day, some of the other days.
- **B. Four colors:** A, with "Every day but Weekday" taken out of the rest. It is the
  largest mix after every day on Shabbat and Yom Tov (447 and 347 squares), and shows as solid
  blocks. The weekday's map has no such sentence, so its legend leaves the line out and has three.
- **C. Five colors** (Danyel's choice, with one more): B, with "Rosh Hashanah and Yom Kippur"
  taken out too, on those two maps only.
- **D. Five shades by how many days**, as before #797. It cannot tell the weekday apart from any
  other missing day.

"Other mixes" as a share of each map's counted squares:

| | Weekday | Shabbat | Yom Tov | Rosh Hashanah | Yom Kippur |
|---|---|---|---|---|---|
| A | 19% | 37% | 32% | 33% | 24% |
| B | 19% | 15% | 14% | 19% | 16% |
| C | 19% | 15% | 14% | 8% | 10% |

None of these shows what the weekday shares with Yom Kippur alone: 162 squares on the weekday's map
and 175 on Yom Kippur's. Danyel asked for that as a color of its own, on those two maps only. With it,
"Other mixes" is 9% of the weekday's squares and 7% of Yom Kippur's. Each legend lists only the mixes
its map can have: four colors on the weekday, Shabbat and Yom Tov, five on Rosh Hashanah and six on
Yom Kippur.

The pictures are mockups. As built the shades differ, because the mockups' green and magenta look
alike to a red-green color-blind reader.

![A, three colors](images/liturgy-days/colors-a.png)
![B, four colors](images/liturgy-days/colors-b.png)
![C, five colors](images/liturgy-days/colors-c.png)
![D, by how many days](images/liturgy-days/colors-d.png)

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
every day's map and in the popup, and `mixes.mjs` counts the squares of each mix.
