# Verses quoted in the liturgy link to the Tanakh map

Status: built as approach B (#783).

## The problem

With the Sources overlay on, the liturgy map's popup names the Tanakh verses a sentence quotes, as
plain text. A reader who wants to see the verse has to find it on the Tanakh map by hand. The
Talmud's popup already links its citations there.

## The change

Each verse name in the popup becomes a link that opens the Tanakh map in a new tab, with that verse
pinned at zoom 3.5 and the References overlay on Liturgy (since #816, the Liturgy overlay). The Torahmap's icon leads each name, to
say where the link goes. The names stay where they are, separated as now, with the dotted underline the Talmud's
quotations have.

![The popup with the verse name underlined (mockup, without the icon)](2026-12-22-liturgy-verse-links/popup.png)

Not included: linking the quoting words in the Hebrew, or naming the verses when Sources is off.

## Approaches: what the link opens

**A. The verse alone.** The verse pinned on the plain map, with its Hebrew and English.

![Leviticus 8:34 on the plain map](2026-12-22-liturgy-verse-links/leviticus-plain.png)

**B. The verse with the References overlay on Liturgy (chosen).** This is the Talmud's way, and it also shows
which other verses the liturgy cites. But its counts are Sefaria's links, while the liturgy map found
its quotations by comparing the words. Of the 1,251 different verses the liturgy map names, 194 (16%)
have no Liturgy count. For those the Tanakh map says "no references in the liturgy" to a reader who
has just come from the liturgy. Leviticus 8:34, the example in the issue, is one:

![Leviticus 8:34 with References on Liturgy](2026-12-22-liturgy-verse-links/leviticus-references.png)

## How it is built

- **The address.** As with the Talmud, a live build's link starts with `https://torahmap.org`, since on
  `liturgy.torahmap.org` a bare path reaches the liturgy again; a preview's stays on its own host. The
  Talmud's `verseLink` holds that rule now. It moves to one function in `@torahmap/site`, which both
  maps call.
- **The verse's id.** The data says `II Samuel 7:14`; the Tanakh's link wants `II.Samuel.7.14`. A small
  function beside `verseRef` in `@torahmap/link/tanakh` turns one into the other. All 6,007 quotations
  in the data are single verses in that form, so there are no ranges to handle.
- **The link itself.** `sourceLine` in `apps/liturgy/src/text.ts` uses the anchor the Talmud's links are
  made with (`packages/kit/src/text/links.ts`), and its style in `popup.css` also covers the line
  under the popup's heading.
- **Imports.** `test/package-imports.test.ts` lets the liturgy import the Tanakh's link code, as it
  does the Talmud.

## Testing

- Unit: the popup's line has one link per verse, each to its own verse; the live and preview
  addresses; a book name with a space in it.
- Data: every verse the liturgy names exists in the Tanakh.
- By hand: open `/liturgy/?day=yom-kippur&overlay=sources&at=musaf.948`, follow the link on a desktop
  and a phone, and see Leviticus 8:34 pinned.
