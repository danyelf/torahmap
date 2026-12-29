# Siddur: the scrolling words, by sentence

**Status: built (issues #883 and #884). It replaces the rows of
[the scrolling words](2026-12-27-siddur-scroll.md); its speed, brightness and place stand.**

## The problem

A row was up to 6 words of a quote and 3 on each side, wherever sentences ended. What fell between
two rows was cut to small print, even inside the quote being said. And words white as the quote
being said were sometimes another verse's.

Psalms 33:20–22, before and after:

![Stop 98, before and after](2026-12-28-siddur-sentences/stop-98.png)

## The rules

- **A new line starts where a square of the liturgy map ends** (Danyel's choice): at every ":", and
  at a "." where the last three words before it also end one of its squares. The siddur's text has a
  "." at pauses too, where the liturgy map's has a comma, so breaking at each would give lines of 4
  words. The generator works this out and the service's file holds it. A sentence of more than 9
  words wraps, at a "." where there is one.
- **Up to 25 words between two quotes show whole**, and so does a quote of up to 25. Small print now
  means that a lot is skipped. Danyel does not mind the taller column.
- **A small line starts with the first new line 25 words or more after the last one started**
  (Danyel's choice), and with each prayer. Fewer than 10 words left of a prayer stay with the line above,
  and a prayer of fewer than 10 is small but whole.
- **A psalm said whole is its name, its first line, a dot for each verse skipped, and its last
  line** (Danyel's choice, issue #889), in place of small lines that did not help a reader know the
  psalm. The dots keep a long psalm looking long: with one "…", 150 and 136 look alike and the words
  crawl. Four psalms open with only a heading, and show the line after it too. In Ashrei the name
  stands over Psalm 145, after the two verses that come first. Musaf's Psalm 92, whose first verse
  stands apart, keeps its small lines.
- **The quote being said is where its verse is.** Before, every pair of words the verse holds was
  marked anywhere in the passage. Now a short stretch does not count if a longer one has already
  said its words of the verse. One over half as long as the longest does: Psalms 19:15 is said twice
  in the Amidah.

| | Before | After |
|---|---|---|
| Full-size rows | 365 | 709 |
| Small rows | 506 | 267 |
| The service at 1× | 8:45 | 8:53 |

A small line stands for 77 words at most, so no other rule is needed for a long stretch with no
sentence end. Four are the same as the one above, as in "כל דבר שהיה בכלל" at stop 82; they are the
liturgy's own repeats.

![Stop 92, before and after](2026-12-28-siddur-sentences/stop-92.png)
![Psalm 136, stop 109, before and after; a psalm said whole now shows as in the last picture](2026-12-28-siddur-sentences/stop-109.png)
![A long skip, stop 82, before and after](2026-12-28-siddur-sentences/stop-82.png)
![Psalms 136, 19 and 93, said whole](2026-12-28-siddur-sentences/psalms.png)
