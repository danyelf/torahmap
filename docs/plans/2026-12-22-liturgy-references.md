# The liturgy as a layer of its own on the Tanakh map

Status: proposed (#816).

## The problem

The liturgy map's verse links open the Tanakh map with References on Liturgy. For 194 of the 1,251
verses the liturgy map names, that page says "no references in the liturgy".

The two count different things. The liturgy map compares the words of the Koren prayer books with the
Tanakh, for five days of services. References counts Sefaria's links from every text it files under
Liturgy: other rites' prayer books, Selichot, the Haggadah. It also drops links to long passages, so
Psalm 27, said daily for weeks each autumn, counts zero for most of its verses. Of the 194, the
liturgy says 185; the liturgy map is wrong about nine (#833).

## The change

1. **A Liturgy overlay on the Tanakh map**, drawn only from the liturgy map's data. The liturgy map's
   links open it, so every verse they name is colored there. The popup names the days that say the
   verse.
2. **References loses its Liturgy category**, so the map has one picture called Liturgy. "All linked
   texts" still counts those links.

![Leviticus 8:34, now on the left and with the new overlay on the right (mockup)](2026-12-22-liturgy-references/leviticus-8-34.png)

## The colors

![Psalms today, and the three ways to color the new overlay (mockups)](2026-12-22-liturgy-references/psalms.png)

- **A. Which days (proposed).** The colors and names of the liturgy map's Days overlay, so a color
  means the same on both maps.
- **B. By how many days.** Reads as a scale, but cannot say which days. The liturgy map's Days
  overlay was colored this way before #797.
- **C. By how many times said.** Nearest to References. It adds up five unlike days, and most psalms come
  out nearly as dark as verses never said.

| Verses | A |
|---|---|
| Every day | 355 |
| Every day but Weekday | 208 |
| Weekday and Yom Kippur | 62 |
| Rosh Hashanah and Yom Kippur | 28 |
| Only one day | 460 |
| Other mixes | 138 |

## What happens to Sefaria's links

- **Remove the category (proposed).** 2,685 verses that only Sefaria links lose their color, 1,967 of
  them linked only from books the liturgy map does not have.
- **Keep it, renamed "Liturgy (Sefaria)".** Keeps the other rites, but there are two liturgy pictures that
  disagree, and the long passages stay missing.

## The stories

Ten stops in two stories show References on Liturgy, and move to the new overlay. "Stories and Laws"
keeps its words. "The Guided Tour" says Exodus 3:15 is the verse naming Abraham that the prayer book
cites most. The liturgy map credits "God of Abraham, God of Isaac and God of Jacob" to Exodus 3:6,
because it has the same words and comes first. Two ways to make them agree:

- **Credit the phrase to Exodus 3:15 (proposed).** Only 3:15 has "the God of your fathers" just before
  it, as the Amidah has "God of our fathers". One line in `QUOTES` in `build.py`; the liturgy map
  names 3:15 too.
- **Move the tour to Exodus 3:6.** The text around those stops has to change with it.

Either way the tour loses "click on the Sefaria link to see the citations", which describes
References.

## How it is built

- `build.py` also writes `public/data/liturgy/verses.json`: for each verse, the numbers in `said.json`
  of the sentences that quote it. About 28 KB. `said.json` already gives each sentence's days,
  services and squares. The two together give the same days for all 1,251 verses as the day files.
- The day names and the Days overlay's colors move out of `apps/liturgy` to a module both maps read.
- `apps/tanakh/src/overlays/liturgy.ts` is the new overlay, with an entry in the overlay catalog.
- The category leaves `references.ts`; `counts.json` stays as it is.

Not included: links from the popup to the places on the liturgy map. That is #817, and this data has what
it needs.

## Testing

- Unit: a verse said on every day, on one day and on none gets its color and its popup line; the
  liturgy map's link opens the new overlay.
- Data: every verse in `verses.json` exists in the Tanakh.
- By hand: Leviticus 8:34 and Psalms 27:3 from the liturgy map's links, and both stories, on a
  desktop and a phone.
