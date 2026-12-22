# Siddur: a title of its own

**Status: proposed (issue #822).**

## The problem

The title painted on the siddur's map is the Tanakh map's: "Torahmap", "A visual concordance to the
Hebrew Bible". The page draws the Tanakh map through `tanakhMap()`, and the title comes with it.
The browser tab and link previews already say "Siddur Map", but the siddur's preview picture
(`public/siddur-og-image.jpg`) shows the wrong title too.

## The wording

![The choices](images/siddur-title/choices.png)

- **A. The page's own name and tagline** (recommended): "Siddur Map", "The Shabbat morning service on
  a map of the Tanakh". It says what is on the map, in the words the link preview already uses.
- **B. "A tour of the Tanakh from the siddur".** Shorter and warmer, but does not say which service.
- **C. "A tour of the Torah from the siddur".** Danyel's first suggestion. The service also quotes
  the Prophets and Psalms, and the map labels only the first row תורה.
- **D. Only drop the tagline.** The page would still be called Torahmap.

With B or C, the tagline in `apps/siddur/src/page.ts` changes to match, so the page has one tagline.

The Hebrew line becomes מפת הסידור ("map of the siddur"), as the Tanakh's is מפת התנ״ך.

![A on a desktop](images/siddur-title/a-desktop.png)
![A on a phone held sideways](images/siddur-title/a-phone.png)

The title keeps its place, width and type. "Siddur Map" is the longer name, so at the same width its
letters are about a tenth smaller than Torahmap's.

## The code

- `apps/siddur/src/mapTitle.svg`: the siddur's artwork, laid out as the Tanakh's is, in a wider
  viewBox.
- `tanakhMap(loaded, titleArtwork)` and `createMapTitle(…, artwork)` take the artwork from the
  page that draws the map. `apps/tanakh/src/text.ts` passes the Tanakh's, `apps/siddur/src/main.ts` the
  siddur's. Where the title goes and how it scales stay in `mapTitle.ts`, for both.
- Redraw the siddur's preview picture with `npm run shots`.
- Tests: `mapTitle.test.ts` passes artwork in, and its assertion on the title's wording goes, since
  tests do not check text readers see.

## Approaches

1. **A second artwork file, passed in** (recommended). Few lines, and either title can be redrawn
   alone. The two files repeat the type sizes and colors.
2. **One artwork with the words filled in.** Says the type once, and could read the tagline from
   `page.ts`. But each name's width would have to be measured or stated, and the Tanakh's artwork
   would no longer be a picture that opens on its own; the wall print reads that file.
3. **Change the words on the siddur page after the map draws them.** Smallest, but the longer name
   overflows its box and sits off center.

## Not changed

The Tanakh map, the liturgy map, and the page's name.
