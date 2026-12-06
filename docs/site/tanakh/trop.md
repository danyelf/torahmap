---
title: Trop
order: 4
group: Overlays
draft: true
---

{{ai_draft}} Trop, or cantillation, is the set of small marks printed above and below the Hebrew letters. They say how each word is chanted when the text is read aloud in the synagogue, and where a verse divides and pauses. You pick one mark, and the overlay shows which verses carry it and how often.

## {{ai_draft}} Choosing a mark

{{ai_draft}} The Trop panel holds a chart of the marks. Hovering over a mark in the chart shows it on the map, and clicking selects it. Clicking it again clears it.

{{ai_draft}} The Tanakh is chanted in two systems. Psalms, Proverbs and the poem in the middle of Job (3:2 to 42:6) have a system of their own, and every other verse is prose. The chart has a tab for each. Each verse is always counted in its own system, so the same sign can count as one mark in Genesis and another in Psalms, and a mark the open tab does not offer is not shown. Dehi, for example, is a mark of the poetic books only. Where a sign has a different name in each system, the chart gives the other name in brackets.

{{ai_draft}} The marks are ranked by how strong a pause they make, and the chart groups them by rank. The prose tab uses the traditional names, strongest first:

- {{ai_draft}} Emperors (<span lang="he">קיסרים</span>) end the verse and its half.
- {{ai_draft}} Kings (<span lang="he">מלכים</span>) divide each half.
- {{ai_draft}} Dukes (<span lang="he">משנים</span>) divide the parts of each half.
- {{ai_draft}} Counts (<span lang="he">שלישים</span>) divide the smallest parts.
- {{ai_draft}} Servants (<span lang="he">משרתים</span>) make no pause, and lead into the next mark.

{{ai_draft}} The poetic tab has two groups: Dividers (<span lang="he">מפסיקים</span>), which divide the verse, and Servants.

## {{ai_draft}} What the colors mean

{{ai_draft}} For most marks, a verse is colored by how many times it carries the mark. The legend has four steps, for once, twice, three times and four or more, running from violet through pink to pale peach. Gray is a verse without the mark. A last step, with a glow, marks the few verses that carry it more often than usual, and the legend gives the count where it starts.

{{ai_draft}} {{example trop-zaqef-qatan}}

{{ai_draft}} A mark that occurs fewer than {{value trop.rareBelow}} times in the whole Tanakh is rare, and has only two colors: pale peach for a verse that carries it and gray for one that does not. Shalshelet is rare: in the Torah it is on four verses, Genesis 19:16, 24:12 and 39:8, and Leviticus 8:23.

{{ai_draft}} {{example trop-shalshelet}}

{{ai_draft}} Hovering over a verse gives the mark and its count, such as "Tipcha ×2". The verse's Hebrew marks each sign.

{{ai_draft}} {{example trop-shalshelet-lot}}

{{ai_draft}} {{example trop-dehi-poetic}}
