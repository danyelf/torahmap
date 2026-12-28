# A welcome page at torahmap.org

Status: proposed (#882). Version B of the mockups.

## Why

torahmap.org opens on a 21-stop tour of the Tanakh, and the Talmud, liturgy and siddur maps open on a
sentence or less. Nothing introduces them together. The reader to design for knows Torah and
concordances, is not excited by new technology, and has been emailed "my son built this cool thing".
They may care most about the Tanakh, the Talmud or the prayers. They should see something worthwhile
at once, then explore.

## The page

![The page on a desktop](2026-12-28-welcome-page/b2-questions-desktop.png)

- **What it is.** A map; a square, a row and a block; every verse stays in its place; tap to read.
- **The same verses, asked different questions.** Genesis four times, under four colorings.
- **What are you curious about?** Each text, with a picture and its questions. A question is a link
  that opens its map already showing the answer.

| Text | Question | Opens |
|---|---|---|
| Tanakh | Which name of God, and where? | search יהוה, אלהים |
| | Is he Jacob, or Israel? | search יעקב, ישראל |
| | Which verses run longest? | Verse Length |
| | Which phrases come back? | Echoes |
| Talmud | Where do Rabbi Yochanan and Reish Lakish appear? | Rabbis, those two |
| | Where does the Talmud argue kal va'homer? | search קל וחומר |
| | Which generation is speaking? | Dating |
| Prayer | Where does Shabbat morning take its words from? | the animated siddur |
| | Where does Yom Kippur say Avinu Malkeinu? | the liturgy map on Yom Kippur, search אבינו מלכנו |

Each link opens on the whole map, so the pattern shows at first sight; a link that names no zoom opens
the Tanakh too close for that.

Text Dating is not on the page (Danyel's choice). It stays on the map.

## Where the Tanakh's map goes

- **A. To `/tanakh/`, beside `/talmud/` and `/liturgy/` (recommended).** The welcome page has `/` to
  itself. A link to `/` that names a view redirects to `/tanakh/`, so links people already have work.
- **B. It stays at `/`, and the Worker shows the welcome page when the link names no view.** Less to
  change. But the map at its opening view has a bare address, so reloading it would land on the
  welcome page, and the dev server, which has no Worker, would need the same rule.

## Claude's calls

- **A plain page.** HTML, a stylesheet and pictures, with no map engine, so it opens fast on a phone.
- **The pictures are drawn by a script** from the same links the questions use, as the share cards are.
- **The links come from one list**, and a test checks that each names a view its map can open.
- **The tour becomes an ordinary story.** `/tanakh/` opens on the plain map with its list of overlays
  and stories, where the tour still is.
- **A way back.** The menu of the Tanakh, Talmud and liturgy maps gets a "Torahmap home" item. The
  siddur has no menu, so it has none for now.
- **Clicks are counted by question**, to see whether the page does better than the tour did.
- **No link to the docs** until #724's pages are published.

## Not included

- A search box over all the maps, a video, or a popup on arriving at a map.
- The AI Act and IEEE VIS maps, which are for other readers.
- Better openings for the Talmud and liturgy maps when reached directly.
