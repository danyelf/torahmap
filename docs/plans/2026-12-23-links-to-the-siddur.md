# Choosing between the liturgy map and the animated siddur

Status: built (#818). A day's link in the verse's popup opens a menu of the two; the two pages
also link to each other; the siddur opens paused; the icons are a samech, and a samech with a play mark.

## The problem

A verse on the Tanakh map links to the liturgy map. Nothing links to the animated siddur, so a reader
cannot choose to see the verse there instead. The siddur plays one service today, Shabbat morning, and
more may follow (#793), so the choice has to hold for several.

## The menu

![The popup of Psalms 92:2, the menu, and the menu with two animations (mockups)](2026-12-23-links-to-the-siddur/menu.png)

A click on a day opens a menu: **Siddur** is the liturgy map at the verse, as the link does today, and
**Animated Torahmap** is the animation, paused at the verse. Each opens in a new tab.

- **Only a day with an animation has a menu**, marked ▾ and tagged with the animation's icon. The
  others open the liturgy map directly, as now: a menu of one is a wasted click. Today that means Shabbat, on the 485 verses that both the
  liturgy map's Shabbat and the animation have.
- **More animations are more rows.** The liturgy map has one page for a day, and an animation plays one
  service of it, so a day with two animations has three rows, each animation with its service's name.
- **The animation's caption names the first verse of a stop**, so for 326 of the 485 verses it names an
  earlier verse of the same passage: Psalms 92:2 opens at the stop for 92:1-16.
- **90 of the animation's 575 verses get no link to it**, since the popup does not list Shabbat for them:
  the two pages use different prayer books. 12 are quoted on other days only, and 78 on none.

![The menu on a phone (mockup)](2026-12-23-links-to-the-siddur/phone.png)

## Between the two pages

![The link on the liturgy map, and the one on the animation (mockups)](2026-12-23-links-to-the-siddur/between.png)

There is one place to go from each, so these are plain links.

- **On the liturgy map**, the popup of a Shabbat morning sentence links to the animation. Of the 715
  sentences there that quote the Tanakh, 605 quote a verse the animation stops at; the others have no link.
- **On the animation**, the samech after the verse opens the liturgy map at the first Shabbat morning
  sentence that quotes it. An icon alone, since the caption is one line on a phone. 479 of the 575
  verses have one. The caption names the first verse of each stop, so it shows at 239 of the 340 stops.

## How it is built

- The menu a click on a Hebrew word opens (`wordMenu.ts`) already places itself, closes on Escape or a
  click elsewhere, and works from the keyboard. That part is a module of its own
  (`popover.ts`), which both menus use, and ↓ and ↑ move between the choices of either.
- A link to the animation is `/siddur/?at=<stop>`, which opens paused today, at the first stop that holds
  the verse. 115 verses have more than one stop.
- One list of the animated services: each one's name, its day, and the services of that day it covers.
  The siddur's page and both popups read it.
- The popups read the siddur's own file (140 KB) to find the stop. A second service is the time to
  write a small file from verse to stop instead.
- The animation finds its sentence in the liturgy map's Shabbat file (212 KB), since `verses.json` names
  only the day's first, which is often on Friday night.
- The siddur is not on the live site, so until it launches (#832) the menu and the links to it show only on
  previews; on the live site Shabbat opens the liturgy map directly.

The numbers are from `measure.ts` and the pictures from `mockups.ts`, both beside the pictures.
