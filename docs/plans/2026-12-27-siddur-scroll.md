# Siddur: the words of the service, scrolling

**Status: approved, and built for desktops (issue #862). It also settles #790. Its rows and small
lines are now as in [by sentence](2026-12-28-siddur-sentences.md).**

## The problem

The siddur's line hops across the map as the service plays, but the words being said are one small
line in the bar at the bottom. It is hard to see where in the service we are.

## The preview

Danyel chose H, the first words of every 25 skipped. After watching the first preview he settled the
speed and what a zoom does, and asked for gray around the quotes, for the quote being said to be the
brightest, for psalms to show their end, and for a button that resets the zoom.

- **Speed:** a skipped word adds 15 ms, up to 100 words. A longer skip takes no longer.
- **A long passage has two rows**, its first words and its last, and the column rests at both. In
  between, its words go by in color. The line waits at its first verse until the column reaches the
  end. This is for quotes of more than one verse with over 25 words left after the first row, unless
  the next quote starts inside them: 29 of the 340, 19 of them psalms. It takes the service at 1×
  from 8:18 to 8:45.

![Psalm 30, playing](2026-12-27-siddur-scroll/psalm-playing.gif)

- **Three levels of brightness:** the quote being said is bright, in the tint its verse has on the
  map. Other words from the Tanakh have their line's color, and the siddur's own are gray. A psalm is
  bright from its first words to its last. The alternative keeps the line's color for the quote being
  said and dims the others, but then they are darker than the gray:

![The quote being said brighter, left, as built; the other quotes dimmed, right. Psalm 30, Hodu, the Shema](2026-12-27-siddur-scroll/said.png)

- **The words move and grow with the map** when the reader pans or zooms.
- **Reset zoom:** a button over + and −, there only while the map is closer in than the whole. It
  puts the whole map back.
- **Where it shows:** windows at least 1000 × 600 pixels. Smaller ones, phones among them, keep the
  bar's line of Hebrew and the speed without the skips.
- **A row too long for the column is set smaller.**
- **The bar** drops its line of Hebrew where the column shows.
- **Reduced motion:** the words go straight from quote to quote.

How it is built, in `apps/siddur/src`: `passage.ts` splits the service's words into rows and what is
skipped between them, `roll.ts` says where the column and the line stand at each moment, and `column.ts` is the
page's part of it. The service's file now holds all its words once, where each quote had its own copy
of up to 20; it goes from 23 to 54 KB compressed.

## Fourth round: how much was skipped

Danyel chose E, the words around a quote in its own line, and asked for enough context to know the
place: none before a quote that opens its prayer, more for one in the middle, something that shows
how far the siddur has moved, and more time where a lot is skipped.

Of the 340 quotes, 44 open their prayer and start their row. The rest have up to 3 words before
them. Between two rows, the skipped text now takes up room, and time:

| | Between two quotes | Words a second at 1× |
|---|---|---|
| G, left | A dot for every 10 words skipped, and the first words of each prayer that is entered or passed | 6.1 |
| **H, right, my pick** | The first 4 words of every 25 skipped, small, trailing off in "…" | 9.5 |

After 154 skipped words:

![After a long skip: G and H](2026-12-27-siddur-scroll/skip-long.png)
![The Shema](2026-12-27-siddur-scroll/skip-shema.png)
![Kadosh, kadosh, kadosh](2026-12-27-siddur-scroll/skip-kedusha.png)

H is the line before the quote and the ellipses in one, and a long skip reads as a long passage. G
is calmer, but its dots say only how far.

**Time.** Each skipped word adds 15 ms to its hop. Hops that skip nothing are as they were. The
longest skip, 305 words, takes 6 seconds, and the service goes from 6:25 to 8:39. The line on the
map slows with the text, so both still arrive together.

G, slowed by the text skipped:

![G playing](2026-12-27-siddur-scroll/skip-dots-playing.gif)

H, slowed the same way:

![H playing](2026-12-27-siddur-scroll/skip-lines-playing.gif)

G at today's speed, to compare:

![G at today's speed](2026-12-27-siddur-scroll/skip-dots-same-time-playing.gif)

The scripts that drew every round's sketches are in commit 6f8a1bf3; the third round's
`gap-sketch.ts` is in 3eeec284.

## Third round: more of the siddur around each quote

Danyel chose B (the rest of the column faint above and below) and stopping at each quote, and asked
for a little more text before and after the quote.

| | Shows | Words a second at 1× |
|---|---|---|
| E, left | 3 words before and 3 after, in the quote's own line | 7.7 |
| **F, right, my pick** | Up to 6 words before and 6 after, smaller, in lines above and below the quote | 10.3 |

![The Shema: E and F](2026-12-27-siddur-scroll/context-shema.png)
![Kadosh, kadosh, kadosh](2026-12-27-siddur-scroll/context-kedusha.png)
![Hodu](2026-12-27-siddur-scroll/context-hodu.png)

E, playing:

![E playing](2026-12-27-siddur-scroll/context-line-playing.gif)

F, playing:

![F playing](2026-12-27-siddur-scroll/context-lines-playing.gif)

Only the quote turns white. Around it, the siddur's own words are gray, and words from the Tanakh
keep their color. Text never repeats: where quotes come close together, they share the words between
them. The words around a quote stay within its prayer.

F gives twice the context and keeps the quote large. E needs smaller text to fit beside Isaiah, and
its longest rows are still cut at the ends.

**Speed is unchanged:** the quotes alone still pass at 3.9 words a second. The words around them are
there to recognize the place, not to be read in full.

The second round's `gap-sketch.ts` is in commit 9863edc2.

## Second round: brightest under Samuel (desktop)

Danyel's note on the first round: the text should be most visible between Samuel and Song of
Songs, with less text at a time and more space between prayers that do not follow on. Phones wait.

The map is empty there: Samuel is short, and Song of Songs starts the row below. On a 1440×900
screen the space is about 145 pixels tall. The words reach its middle, and turn white, as the line
lands on their verse. The map keeps its full size, and nothing dark lies behind the text.

Every version here shows only the quote, up to 6 words, ending early where the siddur pauses: 3.9
words a second, against 5 in the first round. The space between two quotes says how they follow:

| In the siddur | Space between |
|---|---|
| The next quote runs straight on | none |
| Something is skipped within the prayer | about one line |
| A new prayer | about two lines, so the old one is leaving as the new one arrives |

### 1. What shows above and below the space

![Top: A, B. Bottom: C, D](2026-12-27-siddur-scroll/gap-shema.png)
![The same at Hodu](2026-12-27-siddur-scroll/gap-hodu.png)

| | Shows |
|---|---|
| A, top left | Nothing outside the space: two or three quotes at a time |
| **B, top right, my pick** | The same, with the rest of the column faint above and below, over the books |
| C, bottom left | As A, with the 2 words before each quote in gray: 5 words a second |
| D, bottom right | One large quote at a time |

B is closest to the note, and shows what is coming. Its faint words are hard to read where they
cross the books. A is the calmest map.

### 2. How it moves

Gliding, always moving:

![B gliding](2026-12-27-siddur-scroll/gap-glide-playing.gif)

**Stopping at each quote, my pick:** still for the first half of each hop, then on to the next, so
there is a moment to read it:

![B stopping at each quote](2026-12-27-siddur-scroll/gap-rest-playing.gif)

D, stopping at each quote:

![D stopping at each quote](2026-12-27-siddur-scroll/gap-single-playing.gif)

### Still open

- The text's size follows the height of the space. At 1280×720 it still fits, at about 20 pixels.
- When the reader zooms or pans, the sketch's text moves with the space. It could stay put on the
  screen instead.
- The part's name stands at the left, as tall as the space.

## First round

The picks here are the first round's; the second round replaces them on a desktop.

A tall column of the siddur's Hebrew scrolls up as the service plays. Words reach the middle of the
screen just as the line lands on the verse they come from, and turn bright white there. Quoted words
have the color their verses have on the map; the siddur's own words are gray. The text fades out
toward the top and bottom. The part of the service stands at the column's left, turned on its side,
and stays put until the part ends.

![The column beside the map, playing](2026-12-27-siddur-scroll/beside-playing.gif)
![The same on a phone held sideways](2026-12-27-siddur-scroll/beside-phone-playing.gif)

All pictures here are sketches: a column laid over the real page, with the real text and timing.

### How much of the text

The service has 12,080 words, and 340 quotes that the line visits in 6:25. All of the text would
pass at 31 words a second, with jumps of up to 1,800 pixels a second. The quotes alone set the pace,
so the column shows excerpts.

![A to D, left to right](2026-12-27-siddur-scroll/amounts.png)

| | Shows | Words a second at 1× |
|---|---|---|
| A | The whole text | 31 |
| B | Up to 12 words of each quote, 3 before it and 2 after | 8 |
| **C, my pick** | Up to 6 words of each quote and 2 before it; quotes close together run on as one passage | 5 |
| D | One row for each quote, cut at the column's edge | about as B, but the row often cuts the quote off |

C is still faster than reading aloud. It is enough to recognize a prayer, and ½× halves it.
This is the whole text (A) at 1×, for comparison:

![The whole text, playing](2026-12-27-siddur-scroll/all-playing.gif)

### Where the column stands

![In the middle, over the map's left edge, and beside the map](2026-12-27-siddur-scroll/places-desktop.png)
![The same on a phone](2026-12-27-siddur-scroll/places-phone.png)

| | Quotes whose verse is behind the column, desktop | Phone sideways | The map |
|---|---|---|---|
| In the middle, as the issue pictures it | 21% | 41% | full size |
| Over the map's left edge | 6% | 5% | full size, its title covered |
| **Beside the map, my pick** | none | none | about a quarter smaller on a desktop; the same size on a phone |

In the middle, the column often hides the hop it is explaining, and the map's squares show through
the letters. On a phone held sideways the map leaves empty space at both sides, so standing beside
it costs nothing. The middle keeps text and map in one glance, which beside does not:

![In the middle, playing](2026-12-27-siddur-scroll/middle-playing.gif)

## The rest of the design (first round; my calls)

- **Where it shows:** on any screen wider than it is tall. Upright screens keep today's caption.
- **The bar:** where the column shows, the caption drops the Hebrew and the part's name, which the
  column has. It keeps the prayer's name and the verse's link.
- **Going back, scrubbing and speed** need nothing of their own: the column's place is worked out
  from the same position as the lines and colors.
- **Reduced motion:** the text goes straight from quote to quote.
- **Not in the first version:** clicking a word, English, and prayers that quote nothing.

Hodu, the densest line, with 19 quotes running on as one passage:

![Hodu](2026-12-27-siddur-scroll/hodu.png)

## How it would be built (first round)

- **Approach:** ordinary page text in a box beside the canvas, moved with a CSS transform on each
  frame the page already draws. Drawing the letters in WebGL would let lines pass over the text, but
  needs a Hebrew text renderer. A natively scrolling box would fight the player over who sets its
  place.
- **`column.ts`** in `apps/siddur/src`: builds the text, measures where each quote stands, and shows
  a position. It measures again when the window changes size or the fonts load.
- **Its speed** is smoothed by `smoothPace`, as the line's is, given the pixels between quotes in
  place of the hops' lengths. So each quote still arrives on time.
- **The map's place:** `--map-left` in `siddur.css` becomes the column's width; the camera already
  fits the canvas it is given.
- **The data:** each line of `shabbat-morning.json` holds its passage once, with the places where
  words are skipped, and each quote says which of those words are its own. Today each quote has its
  own copy of up to 20 words, which overlap. The upright caption reads the same passage.
- **Tests:** each quote is at the middle when its hop lands, at every speed and going back; a
  passage keeps the siddur's order and marks every skip; layout states for the column on a desktop
  and a phone sideways.

## Not checked

How smooth it is on a real phone: the sketches are recorded frame by frame. The preview link will
show that, and is where widths, text size and fades get tuned.
