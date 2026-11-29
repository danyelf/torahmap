# Wall prints

Two 36×24 inch prints of the map, the haftarah overlay and a search for five
names, as `docs/plans/2026-09-29-wall-print-design.md` describes.

```bash
npm run print             # scripts/print/out/: haftarah and search as .svg, .pdf, .png; proof.pdf
npm run print -- --marks  # the same, with crop marks on a slug outside the bleed
```

It needs network access for the fonts (David Libre from Google Fonts, Inter
from jsDelivr) and `pdftoppm` (Poppler) for the PNGs. The PDFs are what go to
the shop; the SVGs open in Figma, which has both faces; `proof.pdf` is a
letter page to print first, on the paper the prints will use.

To print another view, add a function beside `haftarahSheet` in `views.ts`
that returns a `SheetInput`, and call it from `print.ts`.

## Every echo

`echoes/echoes.ts` draws the picture of every echo for print (#655): each pair of verses sharing a
run of at least 5 words as a faint curve, coloured by the old colour wheel, with the wall print's
book and section titles, as SVG and PNG. Its opening comment lists the options, including a
tilted view. Like the wall prints, it needs network access for the fonts.

```bash
node scripts/print/echoes/echoes.ts                                    # flat
node scripts/print/echoes/echoes.ts --tilt 30 --rise 0.25 --lean 0.05  # tilted 30°
```

`echoes/spiders/` holds the sketches for drawing echoes on the map itself (#651): short hairlines
from each verse toward its echoes, coloured by distance. `render.ts` lists its modes; `crop.ts`
sets the direction hints side by side. Both write to `scripts/print/out/spiders/`.
