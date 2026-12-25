---
title: Echoes
order: 7
group: Overlays
draft: true
---

{{ai_draft}} Echoes marks the verses that share a phrase with another verse anywhere in the Tanakh. A verse is colored by the farthest place it shares a phrase with, from the same chapter out to another section of the Tanakh. A verse with no echoes stays gray.

## {{ai_draft}} What the colors mean

{{ai_draft}} The legend has four steps, nearest first:

- {{ai_draft}} Same chapter, a deep violet.
- {{ai_draft}} Same book, pink.
- {{ai_draft}} Same section of the Tanakh, orange: the Torah, the Prophets or the Writings.
- {{ai_draft}} Another section, a pale yellow.

{{ai_draft}} The map draws I and II Samuel as two books, but here they count as one, following the traditional count of twenty-four books. So do I and II Kings, I and II Chronicles, Ezra with Nehemiah, and the Twelve Prophets.

{{ai_draft}} {{example echoes-whole}}

{{ai_draft}} Hovering over a verse gives how many other verses it shares a phrase with.

## {{ai_draft}} How long a phrase

{{ai_draft}} The slider sets the shortest phrase that counts, in words in a row: "Shared phrase: at least 5 words in a row". It opens at 5 and runs from {{value echoes.minWords}} to {{value echoes.maxWords}}. A lower setting finds more verses, and a higher one only the longer phrases.

{{ai_draft}} {{example echoes-ten-words}}

## {{ai_draft}} How echoes are computed

{{ai_draft}} Every verse is cut into words, counted as Verse Length counts them. Each word is then replaced by the dictionary word it is, the same dictionary that Search uses for forms, so that two spellings or forms of a word match. The "and" and "the" attached to the front of a word are dropped, so <span lang="he">ויאמר</span> and <span lang="he">יאמר</span> are the same word. A word the dictionary has no word for is kept as it is spelled, without points or accents.

{{ai_draft}} Then every run of {{value echoes.minWords}} to {{value echoes.maxWords}} words in a row inside a verse is collected. Two verses are echoes when they share a run of at least {{value echoes.minWords}} words. The longest run they share, up to {{value echoes.maxWords}} words, is kept for the pair, and the slider keeps the pairs whose longest run is at least as long as its setting. A run does not cross from one verse into the next.

{{ai_draft}} A pair is listed once, under its earlier verse, and shows from both verses. The color comes only from where the two verses are, not from how many words they share.

## {{ai_draft}} Formulas

{{ai_draft}} A phrase that stands in many verses is counted like any other. Every verse that holds it echoes every other, so a formula such as "and the LORD spoke to Moses, saying" gives each of its verses dozens of echoes. Leviticus 8:1 is one of them.

{{ai_draft}} {{example echoes-formula}}

## {{ai_draft}} One verse and its echoes

{{ai_draft}} Each verse with echoes has a thin wedge on its square pointing toward each echo, in that echo's color. A wedge is longer toward another section, and shorter on a verse with many echoes.

{{ai_draft}} Hovering over a verse, or pinning it, turns it pale gray, lights its echoes and fades every other verse. Its wedges grow into lines that reach halfway toward each echo and meet the lines growing from it; a wedge to an echo in the same chapter stays short. The Echoes panel lists the verse's echoes in reading order with the shared words marked in the Hebrew.

{{ai_draft}} Clicking an echo in that list while the first verse is pinned sets the two side by side with their shared phrase marked in both. A second click goes to that verse.

{{ai_draft}} {{example echoes-isaiah-kings}}

{{ai_draft}} When a passage keeps echoing across several verses in a row, the lines for the whole passage are drawn, those of the pinned verse at full strength and the rest fainter. Gaps of a few verses do not break the run.

{{ai_draft}} {{example echoes-commandments}}
