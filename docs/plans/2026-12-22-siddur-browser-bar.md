# Siddur: a swipe hides the browser's bar on a phone held sideways

**Status: proposed (issue #813).** A is chosen: on Danyel's iPhone only its swipe hid Safari's bar and
kept it away. Not built yet.

## The problem

Turning an iPhone sideways brings up Safari's bar, which takes height from the siddur's map where
there is least of it. On an ordinary page a swipe hides the bar. Here nothing scrolls, and the map
turns the browser's own touch handling off (`touch-action: none`), so a swipe does nothing.

## The approaches

| | What the reader does | For | Against |
|---|---|---|---|
| **A. A layer over the map (chosen)** | Turns the phone, sees "Swipe up to hide the browser's bar", swipes anywhere on the map | Readers find it; a big target | Covers the map until the swipe, or a tap to dismiss it |
| B. The player's caption takes the swipe | Swipes up on the line of text above the scrubber | Nothing drawn, the smallest change | Did not work on the iPhone; nobody would know; a 34px target at the screen's edge |
| C. Add to Home Screen | Installs the page, opens it from its icon | Opens without Safari's bar | Only for readers who install it |

![A, on an emulated phone with a pretend 50px bar; the blue numbers are the prototype's](images/siddur-browser-bar/layer-before.png)

Full screen, as the ⛶ offers on Android, is not possible for a page on an iPhone. C may need no code:
[since iOS 26](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)
every site added to the Home Screen opens as an app by default.

## The design (A)

- On a phone held sideways the page is a little taller than the window, so it can scroll. The map,
  the player and the zoom buttons are fixed to the window and stay where they are.
- The layer shows while the window is shorter than the largest it can be (`100lvh`), which is what
  a visible bar means. It lies over the map only, so the player keeps working.
- It goes when the bar goes, or on a tap. It returns if the bar comes back, unless it was tapped
  away since the phone was last turned.
- The map then takes drags as it does now. It already refits when the window grows.
- Nothing asks which browser it is. A page opened from the Home Screen has no bar, so no layer.
- The upright ⛶ hint stays as it is.

## What the phone said

Tried by Danyel in Safari on an iPhone: the swipe on the layer hides the bar, and it stays hidden
while dragging the map and pressing play. The swipe on the caption does not.

Still to check on the phone, once built: that it stays hidden while moving the scrubber, and that
the map fills the space with no gap or cut-off player.

## Building it

The prototype (`barPrototype.ts`, `bar-mock.ts` and the `?bar=` link) is thrown away. The feature
gets a test that the layer shows only sideways and only with a bar, and that a swipe on it scrolls
the page while a drag on the map does not.
