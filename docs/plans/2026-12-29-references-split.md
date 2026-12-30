# One overlay for each kind of link from later texts

Status: proposed (#868).

## The problem

References does three jobs under one Category menu: it counts Sefaria's links, it shows one
commentator's comments and citations, and it counts links from the liturgy. Two overlays beside it,
Babylonian Talmud and Liturgy, cover subjects its menu also has, with different counts:

| Subject | In References (Sefaria's links) | Its own overlay | Verses only References colors |
|---|---|---|---|
| Talmud | 9,329 verses, 41,356 links | 6,945 verses, 20,723 passages | 2,425 |
| Liturgy | 3,742 verses, 17,955 links | 1,124 verses, quoted 5,642 times | 2,777 |

A reader who wants "the Talmud" has two places to look and no way to tell which.

## Approaches

![The list of overlays under each approach (drawn, not screenshots)](2026-12-29-references-split/lists.png)

![The menus inside the overlays under each approach (drawn, not screenshots)](2026-12-29-references-split/menus.png)

**A. Better names.** Talmud and Liturgy in the Category menu say they count everything on Sefaria.
A few lines of work. Each subject stays in two places, and the menu keeps its three jobs.

**B. One overlay for each kind of link (recommended).** Commentators becomes an overlay. The
Category menu keeps only counts, and loses Talmud and Liturgy, which have overlays. Each overlay
then has one kind of color, legend and link.

- It costs one more row in the list than today.
- It loses two maps: the links from the Jerusalem Talmud (about a third of Sefaria's Talmud links),
  and those from prayer books and rites the liturgy map does not have. They still count in "All
  linked texts".

**C. Everything inside References.** Babylonian Talmud and Liturgy become choices in the Category
menu, showing the other maps' counts. The list is shortest, and it loses the same two maps. But one
menu then has four kinds of legend and link, and the two newest overlays are a level deeper, where
fewer readers would find them.

## The design (B)

**The list.** Two headings, in the panel's opening list and in the Overlay menu:

- *In later texts*: Links on Sefaria, Commentators, Babylonian Talmud, Liturgy
- *In the Tanakh*: Trop, Haftarah, Verse Length, Echoes, Text Dating

The headings are an addition. Without them B still works, as one list of nine. They show that the
four belong together, and they matter more once the map opens on this list (#887).

**Links on Sefaria** is today's References without the commentators, Talmud and Liturgy. Its colors
and its "View on Sefaria" link do not change.

**Commentators** is today's commentator view, unchanged: colors, lines, citation lists, legend. Its
menu has the five names and starts on Rashi.

**The Beta submenu** (#896) goes, if it has been built by then.

**The story "Stories and Laws"** has three stops on References' Talmud, which move to the Babylonian
Talmud overlay. What they say stays true there: Exodus 22:8 is the 30th most cited of 6,945 verses,
and Deuteronomy 6:4 is in the top 2%. The first stop's "The References view" takes the new name.

Not in this work: a Jerusalem Talmud overlay, more commentators, other ways to get people into the
menu (#830).

## How it is built

- `packages/overlay-catalog` gets a `COMMENTATORS_OVERLAY` entry with its own link key, and each
  entry says which heading it is under. The list and the menu read the headings from there. The
  other maps' overlays name no heading and keep the list they have.
- `apps/tanakh/src/overlays/references.ts` splits in two along its `isCommentator` checks, which go.
  `references/citations.ts` and `references/colors.ts` go with the commentators.
- Both overlays read the same `counts.json`, which the loader fetches once. The data does not change.
- The overlay's id stays `references`, so its telemetry runs on unbroken. Old links to a commentator,
  or to Talmud or Liturgy in References, open "All linked texts".
- Tests: each choice in the two menus has data; a category the menu does not offer opens "All linked
  texts"; the headings hold every overlay once. The existing commentator tests move with the code.

## To decide

1. Which approach: A, **B** or C?
2. What the counts overlay is called: **Links on Sefaria**, or References as now?
3. Talmud and Liturgy in its Category menu: **remove**, or keep as "Talmud (all on Sefaria)" and
   "Liturgy (all on Sefaria)"?
4. The two headings: **add**, or leave to #830?

## Where the numbers are from

Counted from `counts.json`, `talmud/verses.json` and `liturgy/verses.json` in `public/data/` on
2026-12-29. The Jerusalem Talmud's share is from `2026-12-27-talmud-verse-links.md`.
