# Finding a person on the Tanakh map

**Status:** Design, waiting on Danyel, 2026-11-28. Issue #584.

A Tanakh overlay, "People", that lights every verse naming the people you pick, each in a color of
their own, the way the Talmud's Rabbis overlay lights the passages naming a rabbi.

## Why

A word search finds a spelling, not a person. Abraham is אברם until Genesis 17 and אברהם after;
Gideon is also Jerubbaal; 29 different men are called Zechariah. A list that knows who each name
means can light one person's verses, all of them and only them.

## What Sefaria's list holds

Not enough. Sefaria's dump (the one the Talmud overlays read) links 293 of its 1,772 people to
Tanakh verses, but only by "about" links: passages its learning team, source sheets and the
Aspaklaria encyclopedia chose as being about that person. King David has 171, two-thirds of them
ranges (Psalms 18:5-23, I Chronicles 12:17-23). He is named in 1,074 verses. Some of the 293 are
not people at all (Egypt, Moab, the Book of Job). Sefaria has no per-verse name tags for the
Tanakh like the ones it has for the Talmud.

## Approaches

1. **STEPBible's names list (TIPNR)** — recommended. Tyndale House's list of every proper name in
   the Bible, split into individuals, with every verse each is named in and every Hebrew form of
   the name, CC BY. About 2,700 people appear in the Hebrew Bible; more than half are named in one
   verse only. It knows Abram and Abraham are one man, Gideon and Jerubbaal one man, and which
   Zechariah is which. One 8 MB text file, now in `~/data/torahmap/tanakh/raw/tipnr.txt`.
2. **Sefaria's "about" links.** Already parsed for the Talmud, but they answer "where is David
   discussed", not "where is David named", and they cover a tenth of the people.
3. **The ETCBC words the search already uses.** A name is a dictionary word, and ETCBC sometimes
   gives two people of one name separate entries (two men called Ur). But it does not join Abram
   with Abraham, and mostly does not split people who share a name. Meanings search already gives
   this much; an overlay built on it would add little.

## Proposed design

- **An overlay of its own,** "People", on the Tanakh's overlay menu. Search stays a search of the
  text.
- **It works as Rabbis does.** A name box with type-ahead over every English and Hebrew name of
  every person; quick picks for the most-named people; up to four picks, each in its own color; a
  verse naming two picks split corner to corner; nothing picked, nothing lit; the lit verses in
  the shared results list; the picks in the link.

  ![Rabbis quick picks](talmud-rabbis-shots/quick-picks.png)
  ![Two rabbis on the map](talmud-rabbis-shots/pair-overview.png)

- **A shared name asks which.** Typing "Zechariah" offers all 29, each with what TIPNR says about him ("Son of Jehoshaphat", "A singer"), his
  father where that is blank, his period and his verse count.
- **Each person's names are shown with their counts, and can be unticked.** Abraham shows
  "Abram 61 · Abraham 174". This also handles the hard case below.
- **Colors** are the shared pick palette (`pickColors`), not eras: the Tanakh has no era colors
  for them to echo.
- **Data:** a generator in `scripts/tanakh/` reads the raw file and writes one JSON file of people
  (id, English name, Hebrew name, description, name forms, verse ids per form). It loads only
  when the overlay is chosen. The generated file is committed beside the other overlay data in
  `public/data/`; the raw file is not.
- **A person's id** in the data and the link is TIPNR's unique name, the part before
  `=` (`David@Rut.4.17-Rev`), which does not shift between releases the way a list position would.

### The hard case: ancestors whose names are peoples

TIPNR files a tribe or nation under the ancestor it is named for. Jacob's record holds "Israel" in
2,501 verses, almost all of them the people; Judah's holds 811, mostly the tribe and kingdom.
Nothing in the file tells the man from the people. Proposed: names TIPNR marks as a group
("Israelite", "Jew") start unticked; "Israel" starts unticked for Jacob only, by a one-line
exception list in the generator; for Judah, Benjamin and the other tribes, whose own name is the
tribe's, the verses light as they are and the panel says "the tribe included". Whoever builds it checks the quick-pick people by hand for
more cases like Jacob's (Esau and Edom is one) and adds them to that list.

## Not in this work

- Verses that mean a person without naming them ("the king", "he").
- Places. TIPNR lists them too; a places overlay could use the same file later.
- Clicking a name in the pinned verse to pick that person. Rabbis has it; here it needs each name
  found among the verse's words. It can follow once the overlay exists.
- The Talmud's non-rabbis (#581): they come from Sefaria's Talmud tags, not from this list.

## Shared with Rabbis, not copied

The pick state, finder pieces and swatch list are already in `packages/shell/src/overlays/`
(`picks.ts`, `pickFinder.ts`, `swatchList.ts`) and used by Rabbis and the VIS map's list overlay.
The overlay bodies around them (`apps/talmud/src/overlays/rabbis.ts`, 410 lines;
`apps/ieeevis/src/overlays/listOverlay.ts`, 326) are built the same way from those
pieces (how alike line by line is not yet measured). A third would repeat that shape again. Proposed: lift the common body into the shell as one pick overlay that each
text feeds its own data to, and move Rabbis onto it in this work; the VIS list overlay can move
after.

## Left to the builder

- **Verse numbers.** TIPNR uses English numbering (Psalm titles are verse 0, Malachi has a
  chapter 4); the map uses Hebrew. STEPBible publishes the mapping (`Versification/` in the same
  repository). A verse the mapping cannot place stops the generator; a test checks every
  converted verse exists on the map.
- Which forms count as a person's names (the first column of each name line says which: Named,
  Spelled, Aramaic, Group, Greek and others; Greek is New Testament and dropped; Group starts
  unticked).
- Where the quick-pick list is cut.
- Tests: picking lights exactly the person's verses; unticking a name removes its verses; two
  picks split a shared verse; the finder matches other names and Hebrew without vowels; the link
  round-trips.
