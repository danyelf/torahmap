# The liturgy map's day list, readable over the map

**Status: option C, approved 2026-12-22 and built.**

## The problem

The day's name above the liturgy map opens a list of the five days. On a desktop weekday the names
of the prayers under the list are drawn over it, through the names of the days. Zoomed out, as on a
phone or on Yom Kippur, those names are hidden and the list reads cleanly.

The title and the prayers' names share one layer, and the title is added first, so everything after
it is painted on top. The list's own rows are also 26px tall, where the frame's other controls are
at least 44px (`--tap`).

## Approaches

![The list now, and options A, B and C, on a desktop and a phone](images/2026-12-22-liturgy-day-list/options.png)

- **A. Put the title and its list on top.** One `z-index` on the title. The names no longer show
  through; the rows stay small.
- **B. A, and rows like the ☰ menu's.** Rows are `--tap` tall, the list is at least as
  wide as the title, its colors are the menu's, and a ✓ marks the day shown. It covers more of the
  map while it is open.
- **C. B, with each day's Hebrew name.** Matches the Hebrew and English names on the map, but the
  title itself is English only, and the list is wider.

Showing all five days in a row instead of a list was dropped: they do not fit across a phone.

## The change

- `apps/liturgy/src/mapTitle.ts`: the title gets the `z-index`. On `.day-list` it would do nothing,
  since the title's `filter` and `transform` confine it.
- `apps/liturgy/src/liturgy.css`: the rows, width, colors and ✓.
- `apps/liturgy/src/days.ts` holds each day's Hebrew name; `dayPicker.ts` adds it to the row.
- On a screen under 450px tall (a phone held sideways) the rows are 32px, so that all five
  days fit above the story's sheet.
- With a panel open on a small sideways phone the list still doesn't fit, so its height stops at
  the sheet, or at the legend above it, and it scrolls.
- A browser test in `test/layout/liturgy.spec.ts`: with the list open on a desktop weekday, nothing
  is painted over it. It has to let the names take pointer events while it looks, because
  `elementFromPoint` skips them otherwise.

Not part of this: the title's size and place, the other names on the map, and arrow keys in the
list.
