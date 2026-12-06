---
title: Dating
order: 3
group: Overlays
draft: true
---

{{ai_draft}} Dating colors each segment by the generation of the latest rabbi it names, so that a discussion reads from its early voices to its late ones. Each era is one color, and its generations step from darker to lighter.

## {{ai_draft}} The colors

- {{ai_draft}} Zugot, the pairs of teachers before the Tannaim: purple.
- {{ai_draft}} Tannaim, the rabbis of the Mishnah: orange.
- {{ai_draft}} Amoraim, the rabbis of the Gemara: blue.
- {{ai_draft}} The generation at the turn between Tannaim and Amoraim is the lightest orange, and the legend gives it a row of its own.

{{ai_draft}} The legend lists each generation, with the years Sefaria gives it. Neighboring generations share a shade, so there are fewer shades than rows.

{{ai_draft}} A gray segment names no rabbi without doubt, only names that could each mean several people, and the shade is the era's color washed almost to gray. A dim segment names no dated rabbi.

{{ai_draft}} {{example dating-whole}}

## {{ai_draft}} How it is worked out

{{ai_draft}} A segment lists the rabbis named in it, as Sefaria's topics tag them, and each rabbi has a generation. A segment takes the latest generation among the rabbis named without doubt. A name that could mean several rabbis counts only when a segment has no other kind: it then gives the latest generation of those it could be, and the segment is gray.

{{ai_draft}} Hovering over a square shows its generation. Pinning it shows the names in the segment with each one's generation and years, and the Hebrew text marks each name in its generation's color.

{{ai_draft}} {{example dating-shabbat}}

{{ai_draft}} {{example dating-uncertain}}

{{ai_draft}} {{example dating-phone}}

## {{ai_draft}} What it leaves out

{{ai_draft}} The source is Sefaria's tagging of people in the text, so a name it did not tag is not counted.
