# Sefaria link to the text a commentator cites from

**Issue:** #693
**Date:** 2026-11-30
**Status:** Proposed.

## The problem

With a commentator chosen in References, a verse's Sefaria link carries `with=<name>`, such as
`with=Ramban`. That opens Sefaria's panel to Ramban's commentary on the verse's own book. When
Ramban only cites the verse from his commentary on another book, the panel says "No connections
known". The map counts by commentator. Sefaria groups by text: II Chronicles 32:31 is cited by
_Ramban on Deuteronomy_, filed under Quoting Commentary.

## What Sefaria accepts

Tried in the browser:

- `with=Ramban on Deuteronomy|Quoting` opens the panel to that passage. It is the link Sefaria's
  own panel makes when its entry is clicked. Without `|Quoting` the panel finds nothing.
- `with=` takes one text. Two texts separated by a comma show nothing.

## How often a commentator cites from several texts

Counted roughly from the raw export, over the five commentators the menu offers: about 18,700
verse–commentator citations come from one text and about 6,600 from two or more (Abarbanel cites
Isaiah 34:1 from six). In about 12,400 the commentator also comments on the verse.

## Approaches

1. **Ship each citing text's name and link to one of them.** Chosen.
2. The same, naming every text in the link. Sefaria does not accept a list.
3. Link to Sefaria's "All Quoting Commentary" list. No new data, but the reader has to find the
   commentator among the others.

## Design

- **Data.** For each verse and commentator who cites it, `process_sefaria_links.py` keeps the
  number of his citing passages and the text with the most of them; ties go to the text on the book
  that comes first in the Tanakh. The count is of passages (links), after the script's existing
  rules for duplicates and long ranges. `citedBy` changes from a list of names to
  `{ [name]: { count, text } }`.
- **Link.** `getSefariaConnectionParam` is handed the verse and the overlay's data as well as its
  settings. With a commentator chosen:
  - he comments on the verse: `with=<name>`, as today
  - he only cites it: `with=<text>|Quoting`
  - neither: `with=<name>`, as today
- **Popup line.** Shorter, and with the count:
  - "Abarbanel: comments; cites in 3 places"
  - "Abarbanel: cites in 1 place"
  - "Abarbanel: comments"
  - "Abarbanel: none" (replaces "no comment by Abarbanel"; Claude's call)

## Not in this change

Shading citations by their count: #694.
