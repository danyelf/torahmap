# Links from a verse to the Talmud map

Status: proposed (#850).

## The problem

A quotation on the Talmud map already opens its verse on the Tanakh map (#714), under References on
Talmud. There is no way back. The verse's popup says "27 references in the Talmud", and the only way
to see one is "View on Sefaria".

## The change

With References on **Talmud**, the popup names the tractates that cite the verse. Each is a link that
opens the Talmud map in a new tab with the passage pinned.

![The popup, with the menu for a tractate that cites the verse seven times (mockup)](2026-12-27-talmud-verse-links/popup.png)

- **A tractate that cites the verse once is a plain link.** One that cites it more often has ▾, the
  number of passages, and a menu of them: the menu a day has in the Liturgy overlay.
- **Every passage is reachable**, unlike the liturgy's links, which open a day's first sentence.
- **"View on Sefaria" stays**, for the texts the Talmud map does not have.

![The same on a phone (mockup)](2026-12-27-talmud-verse-links/popup-phone.png)

## Which passages

Those the Talmud map itself links to the verse, in the Hebrew or in the English: 20,723 links from
6,945 verses. So a passage opened from a verse names that verse, and its link leads back.

This is fewer than the popup's count, for two reasons:

- **The count covers more books.** Of 41,000 or so references, 60% are from the Babylonian Talmud.
  Another 32% are from the Jerusalem Talmud, and the rest from the minor tractates and others. The
  Talmud map has only the Babylonian.
- **Sefaria links more of the Babylonian Talmud.** Of its 24,870 links, the map's citations match
  20,521 (83%). In the other direction, Sefaria has 20,445 of the map's 20,723 (99%).

So the popup keeps the count, which is what the color shows, and gives the links a line of their own:
"On the Talmud map: …". The Talmud category also gets a caption: "Links from the Babylonian and
Jerusalem Talmuds and the minor tractates."

2,425 verses have a count but no passage on the map, and show the count alone. 41 have a passage but no
count, and show only the links.

In 6,286 of the links (30%) only the English names the verse. A reader who has set the text to Hebrew
only lands on the right passage but sees no link back.

## Approaches

**Where the links go**

1. **In the popup, by tractate (recommended).** It is where the liturgy's links are, and it works on a
   phone. 87% of the verses have five passages or fewer. The line is long for a few: 463 verses are
   cited in more than four tractates, and one in 14. A phone's popup is at most 200 pixels high and
   scrolls, so there a long line pushes the verse down.
2. **In the panel, as the commentators' citations are.** Shows every passage at once, with no menu. On a
   phone the panel is closed, so a reader who came from the Talmud map would not see the list.

   ![The list in the panel (mockup)](2026-12-27-talmud-verse-links/panel.png)

3. **A Talmud overlay of its own, as the liturgy has.** Its color, count and links would all agree. But
   the menu would then offer two maps of the Talmud's references. The liturgy needed one because 194
   linked verses showed "no references"; here it is 41.

**Which passages**

1. **The Talmud map's own citations (recommended).** The link leads back, and no new source is needed.
2. **Sefaria's links to the Babylonian Talmud.** About 4,300 more, but on those passages the map has
   no link to the verse.

## How it is built

- `scripts/talmud/bundle.ts` also writes `public/data/talmud/verses.json`, from the citations it has
  just placed: for each verse, its segments by tractate. 387 KB, 90 KB compressed. It loads with
  References.
- `apps/talmud` gains the link to a passage, beside its data shapes, as `dayLink.ts` is in the
  liturgy: `?at=<segment>` at `hostedUrl(TALMUD, …)`, so a live build opens talmud.torahmap.org and a
  preview its own `/talmud/`.
- `references.ts` draws the popup's line in the Talmud category, through `renderSidebarInfo`. The
  others keep the text they have.
- The part of `dayMenu.ts` that turns a link into a menu becomes a function both overlays use.

## Testing

- Every segment in `verses.json` has a citation of that verse in its tractate's file, and the reverse.
- The popup: one passage is a link; several are a menu; a verse with none shows the count alone;
  the other categories have no links.
- In a browser: from a verse to a passage and back to the verse, on a desktop and a phone.

## Not in this change

- Marking the verse's quotation among others in the passage that opens.
- Coloring the Talmud map by the verses it cites: #31.

The numbers are from `measure.ts`, `menus.ts` and `sefaria_links.py`, and the pictures from
`mockups.ts`, all beside the pictures.
