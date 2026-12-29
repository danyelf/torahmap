# Links from a verse to the Talmud map

Status: approved, with the links in the panel and a view of their own (#850).

## The problem

A quotation on the Talmud map opened its verse on the Tanakh map under References on Talmud, and
there was no way back. The verse's popup said "27 references in the Talmud", and the only way to
see one was "View on Sefaria".

## The change

A new overlay, **Babylonian Talmud**. It colors each verse by how many passages cite it. For the
hovered or pinned verse the panel lists the tractates, with a link to each passage, which opens the
Talmud map in a new tab with the passage pinned. A quotation on the Talmud map now opens its verse
under this overlay, so the two lead to each other.

![The list in the panel (mockup, drawn under References)](2026-12-27-talmud-verse-links/panel.png)

On a phone the panel is closed until the reader opens it. The popup there says how many passages
cite the verse, and the links are in the panel.

## Which passages

Those the Talmud map itself links to the verse, in the Hebrew or in the English: 20,723 links from
6,945 verses. So a passage opened from a verse names that verse, and its link leads back. In 6,286
of them (30%) only the English names the verse, so a reader who has set the text to Hebrew only
sees no link back.

- **References on Talmud counts more**, and stays as it is. 60% of its count is the Babylonian
  Talmud, another 32% the Jerusalem Talmud, and the rest the minor tractates and others.
- **Sefaria links more of the Babylonian Talmud.** Of its 24,870 links, the map's citations match
  20,521 (83%). In the other direction, Sefaria has 20,445 of the map's 20,723 (99%).

## Approaches not taken

- **In the verse's popup, by tractate.** It works on a phone without opening the panel, but needs a
  menu for each tractate that cites the verse more than once.
- **Inside References.** The color and count there include the Jerusalem Talmud, so they would not
  agree with the links.

## How it is built

`scripts/talmud/bundle.ts` writes `public/data/talmud/verses.json` from the citations it has just
placed: 387 KB, 91 KB compressed. `apps/talmud/src/verses.ts` holds its shape and the link to a
passage, and the Tanakh's page loads that module and none of the Talmud map's own code.

The numbers are from `measure.ts` and `sefaria_links.py`, beside the picture.
