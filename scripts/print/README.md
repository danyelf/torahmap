# Wall prints

Two 36×24 inch prints of the map, the haftarah overlay and a search for five
names, as `docs/plans/2026-09-29-wall-print-design.md` describes.

```bash
npm run print             # scripts/print/out/: haftarah and search as .svg, .pdf, .png; proof.pdf
npm run print -- --marks  # the same, with crop marks on a slug outside the bleed
npm run print -- --link '<site link>'  # search.svg, .pdf, .png of the link's search alone
```

A link's search terms must be single Hebrew words searched by meaning, the
site's default for Hebrew, at most five of them. Its view (zoom, x, y) is
ignored: a print is the whole map.

It needs network access for the fonts (David Libre from Google Fonts, Inter
from jsDelivr) and `pdftoppm` (Poppler) for the PNGs. The PDFs are what go to
the shop; the SVGs open in a browser, and each sheet's `.figma.svg` is the one to import into Figma, which sets Hebrew type 0.19 em high otherwise; `proof.pdf` is a
letter page to print first, on the paper the prints will use.

To print another view, add a function beside `haftarahSheet` in `views.ts`
that returns a `SheetInput`, and call it from `print.ts`.
