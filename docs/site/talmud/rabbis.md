---
title: Rabbis
order: 4
group: Overlays
draft: true
---

{{ai_draft}} Rabbis lights every passage that names the rabbis you pick, each rabbi in a color of his own. The rest of the map dims, and the Mishnah loses its violet there, so the only strong colors are the picked rabbis'.

## {{ai_draft}} Picking rabbis

- {{ai_draft}} Type a name in the box. It matches any name Sefaria records for the rabbi, in English or Hebrew, and all the words typed must be in the name. Each suggestion shows his generation and years, and how many passages name him.
- {{ai_draft}} Under "Most named rabbis", buttons for the rabbis named most often are grouped by era and ordered by generation. A button ending in an ellipsis is a name that can mean several people, and choosing it asks which one.
- {{ai_draft}} A picked rabbi can be unpicked from the list. Up to {{value rabbis.maxPicks}} can be picked at once.

{{ai_draft}} Once rabbis are picked, a list under the box gives each passage that names one of them. Clicking a passage pins it and brings it into view.

## {{ai_draft}} The colors

{{ai_draft}} The legend lists each picked rabbi beside his color. With nothing picked, it asks you to pick a rabbi.

- {{ai_draft}} A passage that names one picked rabbi is drawn in his color.
- {{ai_draft}} A passage that names two or more of them is split between their colors.
- {{ai_draft}} A faded passage is a possible match: it names someone who could be that rabbi or another with the same name. A hollow marker in the passage list shows the same thing.

{{ai_draft}} {{example rabbis-hillel-shammai}}

## {{ai_draft}} How it is worked out

{{ai_draft}} A passage names a rabbi for certain when one of its names can mean only him, and possibly when a name could mean him or another rabbi; a possible match is faded. The count shown for each rabbi gives the passages of each kind.

{{ai_draft}} Hovering over a lit passage shows the picked rabbis it names, with a question mark after one that is only possible. Pinning it lists every name in the passage, with each rabbi's generation and years. Clicking a name there shows that rabbi in this overlay. In the Hebrew text, each picked rabbi's name is marked in his color.

{{ai_draft}} {{example rabbis-abaye-rava}}

{{ai_draft}} {{example rabbis-elazar}}

{{ai_draft}} {{example rabbis-pinned}}

## {{ai_draft}} What it leaves out

{{ai_draft}} The rabbis and their names are the ones in Sefaria's tagging of people in the Talmud. A rabbi it did not tag is not here, and a passage that refers to a rabbi without naming him does not light.
