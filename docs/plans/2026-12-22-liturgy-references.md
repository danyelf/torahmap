# The liturgy as a layer of its own on the Tanakh map

Status: built (#816, links back #817).

## The problem

The liturgy map's verse links opened the Tanakh map with References on Liturgy. For 194 of the 1,251
verses the liturgy map names, that page said "no references in the liturgy".

The two count different things. The liturgy map compares the words of the Koren prayer books with the
Tanakh, for five days of services. References counts Sefaria's links from every text it files under
Liturgy: other rites' prayer books, Selichot, the Haggadah. It also drops links to long passages, so
Psalm 27, said daily for weeks each autumn, counts zero for most of its verses. Of the 194, the
liturgy says 185; the liturgy map is wrong about nine (#833).

## The change

1. **A Liturgy overlay on the Tanakh map**, drawn only from the liturgy map's data. The liturgy map's
   links open it, so every verse they name is colored there. The popup says how many times each day
   quotes the verse.
2. **References keeps its Liturgy category, labeled as Sefaria's**: "Liturgy (Sefaria)", with a
   caption saying which books it counts and that it leaves out links to long passages.

## The colors

By how many times the five days quote the verse, on References' scale. The alternatives were which
days, in the colors of the liturgy map's Days overlay, and how many days.

![Psalms in References, and the three ways to color the new overlay (mockups)](2026-12-22-liturgy-references/psalms.png)

A verse is often printed as two squares, one for each half, as Isaiah 6:3 is in the Kedushah.
Squares in a row that quote different words of a verse count once between them; when they share four
words, the verse is said again.

## Links back to the liturgy map

Each day named in the popup is a link. It opens the liturgy map in a new tab, on that day, at the first
sentence there that quotes the verse, pinned under the Sources overlay, which marks the quoting words
and names the verse. A day that quotes the verse more than once still has one link. A live build's
links go to liturgy.torahmap.org; any other build's go to its own `/liturgy/`.

## The stories

Ten stops in two stories showed References on Liturgy, and show the new overlay. "The Guided Tour"
said Exodus 3:15 is the verse naming Abraham that the prayer book cites most. The liturgy map
credits "God of Abraham, God of Isaac and God of Jacob" to Exodus 3:6, which has the same words and
comes first, so the tour stops there, and tells of God speaking to Moses rather than of the message
to the Israelites.

## How it is built

- `build.py` also writes `public/data/liturgy/verses.json`: for each verse, how many times each day
  quotes it, and the first square that does. 97 KB, 34 KB of it the counts.
- `apps/tanakh/src/overlays/liturgy.ts` is the new overlay. It reads the day names, the file's shape
  and the credits from `apps/liturgy`.
- `heatmap.ts` holds the scale it shares with References.
