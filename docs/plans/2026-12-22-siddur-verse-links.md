# Siddur: the verse in the caption links to the Tanakh map

Status: proposed (#791). Approach A is recommended; Danyel has not chosen yet.

## The problem

The siddur page (`/siddur/`) names each verse as the service reaches it, as plain text. A reader who
wants to read that verse on Sefaria, see its echoes or search for one of its words has to find it on
the Tanakh map by hand.

## The change

The verse's name in the caption becomes a link. It opens the Tanakh map in a new tab with that verse
pinned and the Echoes overlay on, and the service pauses at that verse. The Tanakh map already has all
three things asked for: *View on Sefaria* in the popup, the list of echoes, and a search menu on each
Hebrew word.

![What the link opens: I Chronicles 16:8 with its echoes, the Sefaria link, and the menu a click on a word opens](2026-12-22-siddur-verse-links/opened.png)

![The same on a phone](2026-12-22-siddur-verse-links/opened-phone.png)

## Approaches: where the links are

![The three options on a phone, sideways and upright (mockups)](2026-12-22-siddur-verse-links/options.png)

**A. The verse's name is the link (recommended).** One link, with the icon the liturgy map's verse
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

**With Echoes on (recommended).** At its usual setting, 5 words in a row, 54 of the 258 verses the
links would name have echoes (21%); at 4 words, 96. For the rest the popup still has the verse,
Sefaria and word search, and says nothing about echoes:

![Psalms 104:31, which has no echoes](2026-12-22-siddur-verse-links/opened-no-echoes.png)

The alternatives are no overlay, which leaves Echoes a click away for every verse, and References on
Liturgy, which the liturgy map's links open.

## Details

- **Pausing.** An ordinary pause finishes the hop under way, which would leave the service on the next
  verse. Pressing the link goes back to the verse it names instead, so the reader returns to the one
  they left.
- **A press while playing.** The caption can change between press and release. Pausing at the press
  keeps the link on the verse that was pressed.
- **A place of several verses** (46 of the 340) links to its first, the one the caption names.
- **Zoom** is 3.5, as from the liturgy map.
- **Full screen on Android.** A new tab probably leaves full screen. Not checked on a phone.

## How it is built

- `bar.ts` makes the caption's verse an `anchor` (`packages/kit/src/text/links.ts`) and changes its
  address with the caption. A new action, beside `toggle` and `seek`, holds the service at a stop.
  `main.ts` does this with the clock's `seek`, only while the clock is moving, so that a link pressed
  at rest never moves the camera.
- `echoesLink`, beside `referencesLink` in `@torahmap/overlay-catalog`, writes the link; the two share
  one helper. `tanakhUrl` adds the live site's address, as for the liturgy.
- The icon and the zoom are in `apps/liturgy/src/text.ts` now. Both maps need them, so they move to
  one shared function.

## Testing

- Unit: each stop's link names its verse and turns Echoes on; pressing it mid-hop comes to rest on
  the verse it named; pressing it at rest changes nothing.
- Browser: follow the link while playing, on a desktop and a phone, and see that verse pinned and the
  siddur paused on it. The link is at least 24px tall.

The counts come from `2026-12-22-siddur-verse-links/measure.ts`.
