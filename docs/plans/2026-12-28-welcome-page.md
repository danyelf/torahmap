# A welcome page at torahmap.org

Status: approved by Danyel on 2026-12-28 (#882). Version B of the mockups, made
calmer after he saw it built.

## Why

torahmap.org opens on a 21-stop tour of the Tanakh, and the Talmud, liturgy and siddur maps open on a
sentence or less. Nothing introduces them together. The reader to design for knows Torah and
concordances, is not excited by new technology, and has been emailed "my son built this cool thing".
They may care most about the Tanakh, the Talmud or the prayers. They should see something worthwhile
at once, then explore.

## The page

![The page on a desktop and a phone](2026-12-28-welcome-page/calmer-B.png)

- **A verse the reader knows.** Genesis 1:1, then its square, its chapter and its book on a picture of
  Genesis. The first version opened on a diagram of a square, a row and a block, which taught the
  encoding before the reader had seen a map, and the page was too dense (Danyel).
- **A concordance, then overlays.** The page uses both words (Danyel). The picture shows Abraham, Isaac and
  Jacob, more interesting there than the two names of God in the mockup (Danyel), and a link asks where
  else they appear.
- **Places to start.** Three short lists of questions. A question is a link that opens its map already
  showing the answer.
- **Searches in English**, so a reader without Hebrew can follow the words and the list of verses (Danyel
  asked for this). The English finds nearly the same verses: 493 against 500 for the fathers, 2,832 against
  2,892 for Israel and Judah, 512 against 505 for kal va'homer. The three names are also linked in Hebrew,
  which shows that either language works. Two stay in Hebrew: the names of God, both "God" in the English,
  and Avinu Malkeinu, since the liturgy map has no English.

| Text | Question | Opens |
|---|---|---|
| Tanakh | Where is God called יהוה (YHVH), and where אלהים (Elohim)? | search יהוה, אלהים |
| | When is the story about Israel, and when about Judah? | search Israel, Judah |
| | Which verses are the longest? | Verse Length |
| | Where else does Psalm 18 appear? | Echoes, on Psalm 18:18, with its arcs to II Samuel 22 |
| Talmud | Where do Hillel and Shammai appear? | Rabbis, those two |
| | Where does the Talmud argue a fortiori (kal va'homer)? | search a fortiori |
| | Where do tikkun ha'olam (betterment of the world) and pikuach nefesh (saving a life) come up? | search betterment of the world, saving a life |
| Prayer | Which verses does Shabbat morning quote? | the animated siddur |
| | When is Avinu Malkeinu said on Yom Kippur? | the liturgy map on Yom Kippur, search אבינו מלכנו |

Each link but Psalm 18's opens on the whole map, so the pattern shows at first sight. Psalm 18's opens where
both ends of its arcs show, on a phone too: Danyel wanted the arcs seen in context. The other maps already open
whole when a link names no place; the Tanakh's, which opens close in on Genesis, changes to match.

The search finds every Israel and Judah, the sons and the tribe as well as the kingdoms: the data does not
tell them apart.

Text Dating is not on the page (Danyel's choice). It stays on the map.

## Where the Tanakh's map goes

**To `tanakh.torahmap.org`** (Danyel's choice), as the Talmud, liturgy and siddur maps have their own
subdomains. The welcome page has `torahmap.org/` to itself.

- `torahmap.org/tanakh/` redirects to the subdomain. Previews and the dev server, which have one host,
  serve the map at `/tanakh/`.
- A link to `torahmap.org/` that names a view redirects to the same view on the subdomain.
- The link previews, which name a link's view and show its picture, move with the map.

Considered: `torahmap.org/tanakh/` alone, unlike the other maps' addresses; and leaving the map at `/`
with the welcome page shown only when a link names no view, where reloading the map at its opening view
would land on the welcome page.

The siddur and liturgy keep their addresses. The welcome page puts both under Prayer and names each by
what a reader does there.

## Claude's calls

- **A plain page.** HTML, a stylesheet and pictures, with no map engine, so it opens fast on a phone.
- **The picture is drawn by a script** from the link beside it, as the share cards are.
- **The links come from one list**, and a test checks that each names a view its map can open.
- **The tour becomes an ordinary story.** The Tanakh's map opens plain and whole, with its list of overlays
  and stories, where the tour still is.
- **A way back.** The menu of the Tanakh, Talmud and liturgy maps gets a "Torahmap home" item. The
  siddur has no menu, so it has none for now.
- **Clicks are counted by question**, to see whether the page does better than the tour did.
- **No link to the docs** until #724's pages are published.

## Not included

- A search box over all the maps, a video, or a popup on arriving at a map.
- The AI Act and IEEE VIS maps, which are for other readers.
- Better openings for the Talmud and liturgy maps when reached directly.
