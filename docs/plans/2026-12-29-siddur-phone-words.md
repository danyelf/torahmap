# Siddur: the scrolling words on a phone

**Status: proposed (issue #875). Nothing is built.** It brings
[the scrolling words](2026-12-27-siddur-scroll.md), with the rows of
[by sentence](2026-12-28-siddur-sentences.md), to phones.

## The problem

On a desktop the service's words scroll past under Samuel. A phone has only one small line of Hebrew
in the bar, and plays the service faster.

The pictures here are drawings, not screenshots: the page's own map, rows, colors and timing, drawn
to scale without a browser. The map's title and the section names are left out.

## The proposal

**Held sideways, the words stand left of the map. Held upright, they stand under it.** Both places
are empty today, and the map keeps its size in both.

![Sideways, playing from Psalm 30](2026-12-29-siddur-phone-words/sideways-playing.gif)
![Upright, playing from Psalm 30](2026-12-29-siddur-phone-words/upright-playing.gif)

| Today | Proposed |
|---|---|
| ![](2026-12-29-siddur-phone-words/sideways-today.png) | ![](2026-12-29-siddur-phone-words/sideways-beside-shema.png) |
| ![](2026-12-29-siddur-phone-words/upright-today.png) | ![](2026-12-29-siddur-phone-words/upright-below-shema.png) |

- **Size:** 18 pixels sideways, 20 upright. The desktop's are about 24 on a 1440 × 900 screen.
- **A row too long for the column wraps onto a second line.** A desktop sets such a row smaller, but
  on a phone the longest would shrink to 10 to 13 pixels sideways. Upright, about 95% of the 710
  full-size rows fit on one line. Sideways, 82% do on an 844-pixel phone, 61% where a notch takes 47
  pixels of the column, and 50% on a 667-pixel phone.
- **The words stay put when the reader zooms or pans.** On a desktop they move with the map, because
  they stand on it. Here the map has its own part of the screen, so the words are never carried off.
- **The zoom buttons move to the map's bottom left**, which is empty. At the bottom right they would
  cover Psalms, the book quoted most.
- **The bar** drops its line of Hebrew, as on a desktop. Upright, that makes it 26 pixels shorter.
- **Speed:** the desktop's, 8:53 at 1× in place of 6:25, so that there is time to read.
- **Upright still says to turn the phone.** The map is up to a third larger sideways.
- **Colors, brightness, rests, psalms and reduced motion** are the desktop's.

The smallest phone checked, 667 × 331, and a tall one held upright, 390 × 844:

![A small phone](2026-12-29-siddur-phone-words/sideways-beside-small.png)
![A tall phone upright](2026-12-29-siddur-phone-words/upright-below-tall.png)

## Approaches

| | Trade-off |
|---|---|
| **Beside the map, and under it upright (proposed)** | Readable, covers no verse, and the map keeps its size. The eye moves between words and map. |
| Under Samuel, as on a desktop | One glance takes in both, but the space is 57 pixels tall, so the words are at most 10 pixels and run over the books (below). |
| Sideways only; upright keeps the bar's line | Less to build, but a phone is usually held upright, and the room is there. |

![Under Samuel, on a phone](2026-12-29-siddur-phone-words/sideways-gap.png)

## Choices for Danyel

1. Where the words stand: **beside the map sideways, under it upright** | sideways only
2. Speed at 1×: **8:53, the desktop's** | 6:25, today's on a phone
3. The zoom buttons on a phone: **bottom left** | gone, since fingers pinch, though Reset zoom would
   still need a place
4. Other small windows: **upright tablets get the words too; low, wide computer windows stay as they
   are** | phones only

## How it would be built

All in `apps/siddur/src`; the text and timing code (`passage.ts`, `roll.ts`) does not change.

- **`siddur.css`** gives the column a fixed box in two more cases: a phone held sideways (the query
  the file already has), 36% of the width, the notch's inset
  included, so that the map keeps its size; and any upright window too small for
  the desktop's column, 42% of the height above the bar. The canvas and `#map-labels` take the rest.
- **`main.ts`** already fits the map to its canvas and takes the slower timing wherever the column
  shows. What changes is that the canvas may end above the bar, so the room kept clear for the bar
  (in `fitWhole` and `follow`) becomes only the part of the canvas under it.
- **`column.ts`** gets two ways to be placed: on the map, as now, or in its box, where it does not
  follow the camera and long rows wrap. Its fade is a share of the box's height there.
- **Turning the phone** re-places the column through the resize handler that is there now.
- **The bar's line of Hebrew** stays for the windows in choice 4 that have no column.
- **Tests:** the words stand clear of the map, the zoom buttons and the bar both ways up; no row is
  wider than its box; zooming leaves them where they are; turning the phone keeps the place in the
  service. The two phone states in `test/layout/app.ts` expect the bar's line and change with it.

## Not checked

- **A real phone:** how smooth it is, and how the Hebrew font looks. The drawings use Times New
  Roman, the font the page falls back to, from a Mac. The preview link will show both.
- **The notch and Safari's bars:** the drawings leave them out. The notch narrows the words sideways,
  as counted above, so more rows wrap than in the picture.

The drawings come from `measure.ts`, then `sketch.ts`, in the folder beside this file.
