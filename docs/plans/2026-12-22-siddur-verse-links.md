# Siddur: the verse in the caption links to the Tanakh map

Status: built as approach A, opening the Liturgy overlay (#791).

## The problem

The siddur page (`/siddur/`) names each verse as the service reaches it, as plain text. A reader who
wants to read that verse on Sefaria, see its echoes or search for one of its words has to find it on
the Tanakh map by hand.

## The change

The verse's name in the caption becomes a link. It opens the Tanakh map in a new tab with that verse
pinned and the Liturgy overlay on, and the service pauses at that verse. That page has *View on
Sefaria* in the popup and a search menu on each Hebrew word; Echoes is a change of overlay away.

The Tanakh map opens where the siddur's map stands, at the same zoom, so that every square is in the
same place on the screen and only what lies over the map changes: the player goes, and the popup and
the legend come.

![The siddur, and under it the map its link opens, on a desktop](2026-12-22-siddur-verse-links/in-place-desktop.png)

![The same on an upright phone, side by side](2026-12-22-siddur-verse-links/in-place-phone-upright.png)

![The same on a sideways phone](2026-12-22-siddur-verse-links/in-place-phone-sideways.png)

The pictures below, from before this was built, show the map closer up with its panel open.

![The same page with Echoes on: I Chronicles 16:8 with its echoes, the Sefaria link, and the menu a click on a word opens](2026-12-22-siddur-verse-links/opened.png)

![The same on a phone](2026-12-22-siddur-verse-links/opened-phone.png)

## Approaches: where the links are

![The three options on a phone, sideways and upright (mockups)](2026-12-22-siddur-verse-links/options.png)

**A. The verse's name is the link (chosen).** One link, with the icon the liturgy map's verse
links have. It adds nothing to the page but the icon. Sefaria and word search are one click further
on.

**B. Links beside the verse, and the quoted words link to search.** Sefaria and Echoes are one click
away. But the caption is one line, and the links take room from the Hebrew (434px instead of 517px on a
sideways phone); upright, the line is full. The words change every 0.6 to 1.4 seconds while playing,
so they are hard to hit. And 338 of the 2,814 quoted words (12%) are spelled differently from the
verse, so an exact search for them can miss the verse itself.

**C. A popup over the map.** A click on a lit verse shows its text with the links, for any verse and
not only the current one. It is the most to build, since the siddur's page has no popup and its map
takes no clicks, and on a phone it covers much of the map. It can be added later without undoing A.

## What the link opens

**The Liturgy overlay (chosen)**, as the liturgy map's links open: how many times five days of services
quote the verse. It counts the Koren prayer books, while this page's service is Sefaria's *Siddur
Ashkenaz* with its own matches to verses. Of the 258 verses the links would name, 65 (25%) are in no
Koren match, and for those the popup says "Not quoted in these services".

**Echoes.** At its usual setting, 5 words in a row, 54 of the 258 verses the
links would name have echoes (21%); at 4 words, 96. For the rest the popup still has the verse,
Sefaria and word search, and says nothing about echoes:

![Psalms 104:31, which has no echoes](2026-12-22-siddur-verse-links/opened-no-echoes.png)

**No overlay**, which leaves everything a click away for every verse.

## Details

- **Pausing.** An ordinary pause finishes the hop under way, which would leave the service on the next
  verse. Pressing the link goes back to the verse it names instead, so the reader returns to the one
  they left.
- **A press while playing.** The caption can change between press and release. Pausing at the press
  keeps the link on the verse that was pressed.
- **A place of several verses** (46 of the 340) links to its first, the one the caption names.
- **No panel.** The Overlay panel would cover the map's left 380px on a desktop, so the map opens
  without it. The legend opens it.
- **The verse can be hard to find.** At the siddur's opening zoom a verse is about 2px wide, so its
  pinned square barely shows; and if the reader has dragged the siddur's map away from the verse,
  the new map opens away from it too.
- **Full screen on Android.** A new tab probably leaves full screen. Not checked on a phone.

## How it is built

- `bar.ts` makes the caption's verse an `anchor` (`packages/kit/src/text/links.ts`) and changes its
  address with the caption. A new action, beside `toggle` and `seek`, holds the service at a stop.
  `main.ts` does this with the clock's `seek`, only while the clock is moving, so that a link pressed
  at rest never moves the camera.
- `liturgyLink` in `@torahmap/overlay-catalog` writes the link for both maps, and `tanakhUrl` adds
  the live site's address. The siddur passes its camera, read again at the press; the liturgy map
  passes none and opens close up on the verse.
- A link with a verse and a position opens the map at that position with no panel (`inPlace` in
  `viewState.ts`). The map's own links to a pinned verse carry no position and center it, as before.
- Links write the zoom to four decimals. At two, a whole map fitted at 0.1058 would open 4% larger.
- `torahmapIcon`, beside `anchor`, makes the icon that leads both maps' links.
- Space plays and pauses while the link has the focus, as it does after the link is pressed.

## Testing

- Unit: each stop's link names its verse and turns the Liturgy overlay on; a press, or Enter, asks to
  hold the service at the verse named; Space plays while the link has the focus.
- Browser: follow the link while playing, on a desktop and a phone, and see that verse pinned and the
  siddur paused on it. The link is at least 24px tall.
- Browser: after a zoom and a drag, every book's name is within 1px of the same place on both pages.

The counts come from `2026-12-22-siddur-verse-links/measure.ts`, and the side-by-side
pictures from `in-place.ts` beside it.
