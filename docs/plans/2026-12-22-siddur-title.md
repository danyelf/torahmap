# Siddur: the title without its tagline

**Status: proposed (issue #822).**

## The problem

The title painted on the siddur's map is the Tanakh map's, because the page draws that map through
`tanakhMap()`. Its tagline, "A visual concordance to the Hebrew Bible", is not what the siddur page
shows. The page's link-preview picture (`public/siddur-og-image.jpg`) has the same line.

## The change

The siddur drops the tagline. "Torahmap" and מפת התנ״ך stay, at the same size and place.

![The siddur on a desktop](images/siddur-title/desktop.png)
![The siddur on a phone held sideways](images/siddur-title/phone.png)

Danyel chose this over a name of the siddur's own:

![The choices; this is D](images/siddur-title/choices.png)

## The code

- `apps/tanakh/src/mapTitle.svg`: the tagline gets a class, `title-tagline`, as the Hebrew line has
  `title-he`.
- `apps/siddur/src/siddur.css`: one rule hides `#map-title .title-tagline`.
- The artwork's `aria-label`, which screen readers speak, also says the tagline, and CSS cannot
  change it. It becomes "Torahmap" on both pages.
- Redraw the siddur's preview picture with `npm run shots`.

A second artwork file for the siddur would leave the Tanakh's label alone, but repeats the whole
title to remove one line.

## Not changed

What the Tanakh map shows, the liturgy map, and the siddur's name and tagline in the browser tab
and link previews ("Siddur Map").
