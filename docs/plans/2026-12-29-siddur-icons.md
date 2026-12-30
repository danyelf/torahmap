# Icons for the siddur and the animation

Status: proposed (#891), not built.

## The problem

Links to the liturgy map carry a samech, and links to the animated service carry the same samech with
a small play mark. At 18 pixels the two look alike, and Sefaria's own icon is also a samech, while
the popups that show ours have a "View on Sefaria" link.

## Approaches

![Today's icons and three pairs, large and on the pages that show them (mockups)](2026-12-29-siddur-icons/options.png)

- **A. An open book, and a play mark alone (recommended).** Different in shape and in color, with no
  letter to mistake for Sefaria's. The play mark no longer says what it plays, but in the menu and on
  the liturgy map the words "Animated Torahmap" are beside it, and in the verse's popup it follows the
  day's name.
- **B. The book, and the Torahmap's tav with a play mark.** Says whose animation it is, but on the
  liturgy map it sits just under the plain tav that leads to the Tanakh map, so two icons look alike again.
- **C. Rows of squares, and the play mark.** The squares are what the liturgy map draws, but every map
  here is rows of squares, and at 18 pixels they read as a calendar or a keypad.

A different color for one samech, or another letter for the siddur, was left out: the first still looks
like Sefaria's, and no other letter says siddur.

## What changes

- `siddurIcon` in `apps/liturgy/src/icons.ts` draws the two new pictures. Its callers, the tile, the
  18-pixel size and the link texts stay.
- The Torahmap's own tav (the favicon) stays.
- The icon line in `2026-12-23-links-to-the-siddur.md` is brought up to date.

`options.png` is drawn by `mockups.ts` beside it, over the screenshots published for #858.
