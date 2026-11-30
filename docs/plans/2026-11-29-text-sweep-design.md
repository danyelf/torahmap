# Sweep the text readers see for AI-sounding language (#680)

Status: built for the Tanakh and the shell; the other three maps and the References overlay follow.

## Why

On #674 Danyel asked for "a complete text sweep across everything to remove and reduce 'ai'ish
language". In the same note he cut a legend line explaining that a verse a commentator both
comments on and cites is drawn split, and asked for Sefaria's short bio of the commentator instead.
That one edit is the clearest sample of what he wants: less text about how the map works, more
text about the thing itself.

Most of the site's text was written by an agent. It is mostly plain already, so the work is less
about banned words than about lines that should not be there at all, and sentences that say a
thing twice.

## What counts as AI-sounding here

These are the rules the sweep applies. Each comes from text on the site today.

1. **No captions that explain the drawing or the controls.** A legend says what the colors mean.
   How to hover, click or compare belongs once, in the Controls table of the About panel, which
   already says it. A line like "A verse in more than one reading is split corner to corner, one
   band each" goes, as its twin did on #674.
2. **No account of how the data was processed** unless a reader needs it to read the map right.
3. **Say what is there, not what it reveals.** No "shows their patterns", "lets you explore",
   "the reasoning behind it".
4. **Say it once.** No doubled phrases ("the estimate it was given and the reasoning behind it"),
   no lists of three built for rhythm, no "not just X but Y", no colon followed by the same thing
   again.
5. **Shorter wins.** A legend line can be a fragment.
6. **Leave facts alone:** names, numbers, sources, licenses, Hebrew, and text quoted from sources
   (the Wikipedia dating notes, Sefaria bios, verse text).

Em dashes are not banned outright. The tour uses them well in places, and some of that text is
Danyel's. They go only where a comma or a full stop does the same job.

## Samples

Real lines from the site, with what the sweep would make of them. These are the thing to judge: if
the direction is wrong, it is wrong here.

| Where | Now | After |
|---|---|---|
| Echoes legend | Color shows how far away a verse's farthest echo is · A verse with no echo is gray · Hover or select a verse to light its parallels · With a verse selected, hover or click a parallel to compare the two | Color: how far away the farthest echo is · Gray: no echo |
| Haftarah legend | A portion and its haftarah (…) share a color · A verse in more than one reading is split corner to corner, one band each · Hover a reading to light it and its haftarah; click one to pin it | A portion and its haftarah (…) share a color |
| Text Dating description | Colors each passage by the period scholars date it to, from before the monarchy through the Hellenistic era. A pinned verse shows the estimate it was given and the reasoning behind it. | The period scholars date each passage to, from before the monarchy to the Hellenistic era. Pin a verse to see the date and why. |
| Hebrew text credit | The Hebrew text, from Hebrew Wikisource, downloaded via Sefaria. The Trop overlay reads its cantillation marks out of this edition, and Hebrew search matches it with vowels and cantillation ignored. | The Hebrew text, from Hebrew Wikisource via Sefaria. Trop and Hebrew search use it. |
| Page text without JavaScript | Torahmap lays out all 23,000 verses of the Hebrew Bible — Torah, Prophets and Writings — as colored squares, each in a fixed place, so that search results, commentary and haftarah readings show their patterns across the whole text. | Torahmap draws all 23,000 verses of the Hebrew Bible, Torah, Prophets and Writings, as colored squares, each in a fixed place. Search, commentary and haftarah readings color the squares. |

## Where the text is

Everything a reader sees, on all four maps (Tanakh, Talmud, IEEE VIS, EU AI Act) and in the shared
shell:

- the About panel, including credits and their notes
- overlay names, descriptions, legends and legend captions
- the hover and pinned popups
- search messages, the word menu and the meaning rows
- the story panel's titles and descriptions, and the story text in `packages/stories/markdown/`
- loading and error notices, empty states, button titles and labels read aloud by screen readers
- the page's description, share-card text and image alt text (`@torahmap/site`, each app's `page.ts`)

Not in scope: README, docs, code comments, and text that comes from a source.

## Approaches

- **Sweep by hand, one PR (recommended).** Read every surface above in the running app and in the
  code, rewrite against the rules, and put a before/after table in the PR, grouped by map and by
  surface so the Tanakh can be read first. Screenshots of every legend and panel that changed.
- **Move all text into one file per map first, then edit it there.** It would let the whole voice
  be read in one place, but it touches every overlay, collides with #674 and #676, and pulls text
  away from the code that fills it in. Rejected.
- **A check that fails on banned words.** AGENTS.md rules out tests on text readers see, and what
  sounds AI-written here is mostly rhythm and extra lines, which a word list does not catch.
  Rejected.

An addition the recommended approach can carry: the six rules above, cut to a few lines, as a
"Text readers see" section in AGENTS.md, so new text starts out this way. It costs a paragraph and
saves the next sweep.

## Calls made without Danyel (questions on the board)

- **All four maps in one PR**, Tanakh first in the table. The alternative is Tanakh and the shared
  shell now, the other three maps in a second PR.
- **Stories get light edits, each shown before and after.** They are narrative, and parts are
  Danyel's own writing, so the edits stay to the rules above and leave the telling alone. The
  alternative is leaving stories out.
- **#674 first for the References overlay.** #674 rewrites that overlay's text. The sweep starts
  from main now, leaves the References overlay for last, and takes it after #674 merges.
- **Add the rules to AGENTS.md.** The alternative is leaving AGENTS.md as it is.

## What is left to the builder

Each individual rewrite, against the rules and the samples. Danyel judges the wording in the PR's
table and on the preview link.
