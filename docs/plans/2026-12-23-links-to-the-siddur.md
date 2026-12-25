# Choosing between the liturgy map and the animated siddur

Status: proposed (#818). Settled: the links go both in the verse's popup and between the two pages, and
the siddur opens paused. Open: how the popup offers the choice, and the icons.

## The problem

A verse on the Tanakh map links to the liturgy map (#817). Nothing links to the animated siddur, so a
reader cannot choose to see the verse there instead. The siddur plays one service today, Shabbat
morning, and more may follow (#793), so the choice has to hold for several.

## The model

The liturgy map has **days**: Shabbat is one page, from Friday night to Saturday night. An animated siddur
is one **service** of a day, and a day could have several. So a verse has two lists: the days whose map
quotes it, and the animated services that stop at it. Either can be empty: of the 575 verses the siddur
stops at, the liturgy map quotes 485 on Shabbat, 12 on other days only, and 78 never, because the two
pages use different prayer books.

## How the popup offers the choice

![Six ways to offer the choice, on the popup of Psalms 92:2 (mockups)](2026-12-23-links-to-the-siddur/choices.png)

The mockups pretend that Yom Kippur has an animated siddur too.

1. **Two icons after each day.** The choice stands beside the day. But the icons have to explain
   themselves, one icon cannot say which of a day's services it plays, and for 90 of the 575 verses
   there is no Shabbat in the list to hang it on.
2. **The day opens the map, and an icon after it opens the animation.** The least added: one icon,
   where there is an animation. It has the same two gaps as 1.
3. **A line for each kind of page (recommended).** The two lists of the model, one line each, led by
   the icons of 1. Words say what the icons mean, each service has its own name, and a verse only the
   siddur has gets only the second line. It costs one line of the popup.
4. **A line for each day.** The clearest to scan, but up to six lines on a phone, over the map.
5. **A switch says where the days open.** Every link changes meaning with the switch, and most days
   have nothing to open under Animation.
6. **One link, and the page it opens has the switch.** The popup stays as it is, but the siddur is two
   steps away.

## The icons

![Three pairs of icons, large and at the size they are used (mockups)](2026-12-23-links-to-the-siddur/icons.png)

**b, the samech with a play mark, is recommended**: ▶ already means "play" to everyone. In a, at the size used,
the speed lines read as another letter beside the samech. c draws what each page shows, but the arc
reads as headphones. The samech needs its traditional shape: in a plain modern font it is an "o".

## Between the two pages

![The link on the liturgy map, and the one on the siddur (mockups)](2026-12-23-links-to-the-siddur/between.png)

- **On the liturgy map**, the popup of a Shabbat morning sentence has the same "Animated" line. Of the 715
  sentences there that quote the Tanakh, 605 quote a verse the siddur stops at; the others have no line.
- **On the siddur**, the samech after the verse opens the liturgy map at the first Shabbat morning
  sentence that quotes it. An icon alone, since the caption is one line on a phone. 479 of the 575
  verses have one.

## How it is built

- A link to the siddur is `/siddur/?at=<stop>`, which opens paused today, at the first stop that holds the
  verse. 115 verses have more than one stop. Other services add `service=`, which the link already has.
- One list of the animated services: each one's name, its day, and the services of that day it covers.
  The siddur's page and both popups read it.
- The popups read the siddur's own file (140 KB) to find the stop. A second service is the time to
  write a small file from verse to stop instead.
- The siddur finds its sentence in the liturgy map's Shabbat file (212 KB), since `verses.json` names
  only the day's first, which is often on Friday night.
- The siddur is not on the live site, so links to it show only on previews until it launches (#832).
- The link on the siddur goes beside the one #842 adds, so it is built after that merges.

The numbers are from `measure.ts` and the pictures from `mockups.ts`, both beside the pictures.
