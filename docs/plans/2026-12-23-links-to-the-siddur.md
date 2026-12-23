# Choosing between the liturgy map and the animated siddur

Status: proposed (#818).

## The problem

A verse on the Tanakh map links to the liturgy map (#817). Nothing links to the animated siddur, so a
reader cannot choose to see the verse there instead.

The siddur plays one service, Shabbat morning. It stops at 575 different verses, 115 of them more
than once. The Liturgy overlay counts 497 of the 575; for the other 78 it says "Not quoted in these
services", because the two pages use different prayer books.

## Approaches

![A, a link in the verse's popup. B, links between the liturgy map and the siddur (mockups)](2026-12-23-links-to-the-siddur/options.png)

**A. The choice is in the verse's popup (recommended).** Under the days, a second link opens the siddur
at the first place it stops at the verse. The two choices stand together. The siddur's caption links
back to the same popup (#791), so a reader can go from either page to the other through the verse.

**B. The liturgy map and the siddur link to each other.** A Shabbat morning sentence links to the
siddur, and the siddur's caption links to the sentence. From the Tanakh map the siddur is then two
steps away, and not always there: of the 497 verses, the popup's Shabbat link opens on Shabbat morning
for 404, and on another service, or not at all, for 93. The caption would also hold two links, in
little room on a phone.

**C. One plain link between the two pages, each opening at its start.** The least to build, but the
reader loses the verse.

A does not rule out B, which can be added later.

## How A is built

- The overlay also reads the siddur's file, `siddur/shabbat-morning.json` (140 KB), as an optional file,
  and finds the first stop that holds the verse.
- The link is `/siddur/?at=<stop>`, which works today. It opens paused there, and the reader presses ▶.
- A verse the siddur does not stop at has no second link.
- The siddur is not on the live site, so the link shows only on previews until it launches (#832).
