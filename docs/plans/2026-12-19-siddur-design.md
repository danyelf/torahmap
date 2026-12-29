# Siddur: a service played on the Tanakh map

Status: built, in PR #777 (issue #762). Live at siddur.torahmap.org and torahmap.org/siddur/, both
public. It replaces the story that #771 built; #771 is closed unmerged and kept as a reference.

## Why

A friend asked which parts of the Tanakh you hear in shul on a Shabbat morning. The answer is a
fun reference, not a tool for study: press ▶ and watch a line hop across the Tanakh, verse by
verse, in the order the service says them, while the verses heard so far fill in with color. A
scrubber takes you back or forward to a part of the service. Later the reader picks which service
to watch; for now there is one, Shabbat morning (Ashkenaz), and it is a prototype.

## What #771 left

#771 played the service as a story of 209 stops. It works, but it bent the story machinery out of
shape: generated Markdown stops, `play`, `compact` and `wash` in the story format, a `line=`
setting in the link, a special case for pinning, and a change to when the map keeps its lines up
between stops. Two things it still needed do not fit a story at all:

- **Lines vanish on a fast scroll.** A story knows only the stop it leaves and the stop it
  reaches, so a skipped stop's lines were never drawn, and crossing into a new part of the service
  clears every line.
- **A line of the service that quotes many places shows one.** Hodu quotes 19 places and the story
  pinned one.

What carries over from its branch (`issue-762`):

- **The data.** `scripts/overlays/liturgy/` (download, `sections.txt`, the generator) writes
  `shabbat-morning.json`: 199 lines of the service, each with its part, section, opening Hebrew
  and the verses it quotes. It handles the lines left out, a whole chapter linked to one line, and
  the Akedah as one block. 339 hops in all: 152 lines are one place, and Hodu, the longest, is 19.
- **The colors.** Six parts, each on a ramp of hue and lightness (`liturgy/colors.ts`).
- **The look of a hop.** The hop just made is bright, the one before it fades, older ones go;
  this design grows that into the trail below. Hops are #766's curved one-way lines with an arrowhead at
  the end; the decisions on #766's rules are in #771's comments.
- **A bug to fix.** The words a line takes from its verses are marked by matching pairs of
  neighbouring words. It misses words the Tanakh joins with a maqaf (`הַ֥לְלוּ־יָ֨הּ` against the
  siddur's `הללויה`) and words Daat spells with an extra ו or י (`שעומדים` against
  `שֶׁ֣֭עֹמְדִים`).

## Goals

- Press ▶ and watch the service: a line hops through every place it quotes, in the order said.
- Drag the scrubber to any point of the service; the lines never vanish or jump.
- Pan and zoom the map as everywhere in Torahmap.
- Made for a phone held sideways; a desktop gets the same with more room.

## Non-goals

- Choosing the service. The page takes the service as a setting (`?service=shabbat-morning`) so a
  menu can come later, but ships one. Shabbat morning is a prototype of the player, not a
  commitment to its data or look for other services.
- Reading the service: the caption shows one line of it, cut short.
- English. Every English siddur in Sefaria's export leaves the Shabbat sections empty.
- Search, overlays, stories and the panels of the Tanakh page.
- The Liturgy overlay for exploring one verse in the Tanakh app. It can come back from #771 as
  its own issue.

## Anti-goals

- Bending the shell or the story format for the player.
- Lines that disappear when the reader moves faster than the playback.
- A camera that jumps.

## Approaches

1. **A slim page of its own** (chosen). `/siddur/` with its own entry script, built on the engine. It owns one state, where in the
   service it is. Nothing else bends for it.
2. **A third mode of the app.** `createApp` gets a "player" mode beside explore and story. Free
   camera, loading and links, but it is #771's problem again in a bigger file: player branches
   through code made for panels and stories.
3. **A play bar on the Liturgy overlay.** The least new structure, but an overlay cannot drive the
   camera or pause on a gesture, so the overlay contract would grow both for one overlay.

## The page

At `/siddur/`, a page beside the Tanakh's in `packages/site`, with its own entry. The link carries
the service and, my call, where in it the reader is (`at=`, a place number), so a link reopens at
that point; it opens paused there.

The whole Tanakh map, with a bar along the bottom (layout A below, chosen):

- **▶ / ❚❚** at the left.
- **The speed** beside it: a button that steps through ½×, 1×, 2× and 4× and shows the one in use.
  It sets the pace of playing, and leaves seeking, and settling after a pause, as they are. It
  lasts as long as the page and is not in the link.
- **The scrubber**: the service from start to end, colored by its six parts, each part as wide as
  its share of the hops. Each line of the service gets a width in proportion to its hops, so the
  long mosaics read as long.
- **The caption**, one line above the bar: the part, the prayer and the verse the hop has reached,
  then the line's Hebrew on one line with the words it takes from the Tanakh bright and the rest
  dim, cut short with an ellipsis.

![The three layouts; A was chosen](images/siddur/layouts.png)

On a phone held sideways (844 × 390) the caption stays one line, and the bar and caption keep
clear of the notch (layout A, chosen):

![Phone in landscape; A was chosen](images/siddur/phone-landscape.png)

**Held upright**, a phone shows the ⛶ symbol over the map, which still draws and plays. On
Android the symbol is a button: it opens the page full screen and locks it to landscape. An
iPhone's Safari allows neither for a page, so there the symbol is a picture with "Turn your phone
sideways", and the page takes the landscape layout when the phone turns. A screen up to 768 px
wide held upright counts as a phone, as in the shell, so an iPad mini held upright gets the symbol;
other iPads get the ordinary layout. Full screen but still upright, where the browser refuses the
lock, the symbol goes away.

## Playback

**What is played.** A hop goes from one place to the next, in the order the service says them:
within a line through each of its places in turn, then on to the first place of the next line. A
place is a run of consecutive verses in one chapter, drawn from its first verse, as in #771. The
player's state is a position in the hops, fractional while a hop is growing.

**Pace.** A hop takes one of three times, by how far it goes on the map
([2026-12-22-siddur-hop-times.md](2026-12-22-siddur-hop-times.md)), so the service takes 6:25 at 1×.
Within each hop the tip's speed is smoothed: the distance it has drawn is a
monotone cubic (PCHIP, Fritsch–Butland) through the distance to each stop at the time it is reached, with a
slope at each stop the harmonic mean of the speeds of the hops either side. So every verse is still
reached on time, but the speed changes over about a hop instead of jumping at the verse: the tip
slows into a run of short hops and speeds up out of it. The lines and the colors both follow this
drawn position, so they stay together, the colors changing over the last 30% of each hop
(`2026-12-22-siddur-light-on-arrival.md`); under reduced motion it draws whole stops as before.

**Each verse is in one of four states:**

| State | Drawn |
|---|---|
| Not heard yet | The map's dim gray, as a verse the service never quotes |
| The current verse | The first verse of the place the newest hop reaches, while its line is said: nearly white, tinted with the line's color, as a standout with a halo, drawn `STANDOUT_LARGE` times its size. The place's other verses are in the line being said. |
| In the line being said | Its part's color as a standout with a soft halo, the engine's way of keeping a square visible at every zoom. All 19 places of Hodu glow softly while the trail goes through them. |
| Heard already | Its part's color, plain |

A verse the service never quotes looks the same as one not heard yet: watching is how you find out.

**The lines: a trail of five hops.** At step 10, the map shows 5→6 faintest, each hop after it
brighter, 9→10 at full strength with its arrowhead, and point 10 bright. Moving on to 11, over one
hop's time and together: 5→6 pulls in from 5 toward 6 like a tail, the others each step down one
brightness, 10→11 grows from 10 to its arrowhead. As it nears point 11, point 10 dims to its line's
soft glow (or to heard, if the line has ended) and point 11 lights up. The arrowhead passes to the
newest hop. So does a bright tip, for the eye to follow: the last stretch of the newest line widens and
turns to the color of the current verse, and fades as the next hop sets off. The colors move with the
lines, forwards and back. The aim is cinematic: one body moving
through the text, never lines flicking on and off. The lines are #766's curved one-way lines.

**The path is one smooth curve.** The hops run along a natural cubic spline, centripetal knots,
solved once over the whole service, through every stop and through a point in the middle of each
hop: off to its left by a tenth of its length, or by 30 map units (a verse is 6) when that is
further. A hop to the same verse or a verse or two on is about a pixel long on the whole map, so it
still goes out and back, and a hop within one verse rises above it. So there is no corner at a verse
and no sudden change in how sharply the line turns: Hodu reads as round loops. On a run of
neighbouring verses the curve makes a small sawtooth rather than a swirl of loops. The loops scale
with the map like everything else on it ([why](2026-12-22-siddur-least-bend.md)). Through stops
only, the spline lost the bows and swung wide round short hops; through a quarter, half and three
quarters of each hop it kept the old look but tried too hard. The pictures are in the retrospective
folder `2026-12-19-liturgy-player/g2-explore/` and `c2-build/`.

**Scrubbing.** Dragging the scrubber pauses playback. The map follows the thumb by playing the hops
it passes, sped up, so the lines bounce through them rather than vanish; dragging back plays them in
reverse. A fast drag passes several hops between two frames, so the trail grows longer to cover them
all, and shrinks back to five as it slows. The camera follows them, moving to fit each hop as it is
played, so the reader always sees where the scrubber has landed. Letting go leaves it paused there.

**The camera.** It pans and zooms as everywhere in Torahmap, at the same zooms, and opens on the
whole map. Any pan or zoom by the reader pauses playback. When playback runs or the scrubber is
dragged, the camera glides, never jumps, out just far enough to show where the hop under way starts,
every place of the line it reaches and where the next hop lands; if they are already on screen it
does not move. It does this again whenever a hop is about to leave the screen, and never zooms in by
itself. So a reader can zoom into Psalms, press ▶, and watch Pesukei Dezimra close up until a hop
goes to Exodus. A turn of the phone or a resize fits the whole map again while neither the reader
nor the playback has moved it.

**The end.** Playback stops on the last hop; ▶ there starts again from the top.

## The data

The generator moves over from #771 to `scripts/siddur/`, writing
`public/data/siddur/shabbat-morning.json`, with two changes:

- **The order within a line.** Sefaria's links give a line's verses in the Tanakh's order. The
  order said is found in the line's own text: each place is located by where its matched words
  first fall, and the places are sorted by that. Daat writes Hodu as one paragraph with each verse
  in it once, so its order comes out as said (I Chronicles 16:8–36, then Psalms 99:5, 99:9, 78:38,
  40:12 …). A place whose words are not found keeps its Tanakh order after the places that are.
  To measure while building: how many places are not found, and whether a verse found twice in one
  line (or in both I Chronicles 16 and Psalms 105, 96) lands in the right place.
- **The marked-word fix** above: compare words without ו and י, and also as the maqaf joins them.

## How it is built

- **One clock, one frame loop.** The state is a position in the service. The lines and the colors are
  worked out from it on each frame, the colors by blending the picture at one stop into the next with
  the renderer's `fade`. So they cannot drift apart, and going back needs no code of its own. The
  camera has its own motion, a step toward its target in the same loop.
- **Considered and dropped:** a map view object pulled out of `createApp`, which would move about 250
  lines to share what the engine mostly offers already; and a timed cross-fade and camera glide
  started by each hop, which run late behind the lines, do not reverse with them, and in a scrub
  restart too often to get anywhere.
- **The siddur page** uses the engine, the Tanakh's layout, base colors and labels, and its own pure
  modules: the hops of a service, the trail, the pictures, the clock and the camera; and the bar and
  caption. `createApp` hardly changes: sizing the canvas moves to the engine.
- **One new verb in `pointers.ts`**, `set`, draws lines exactly as given: where each starts and ends,
  its opacity, its arrowhead. The renderer's own growing and fading stays as it is for Echoes and
  the EU AI Act. #773 changes the same file.
- **Pointers along cubics.** A pointer can carry `cubics`, two cubic Béziers end to end from its
  start through a middle point to its end, in place of its bow. Their length is measured once, in
  64 steps, when the pointers are given; the shader draws them in 64 pieces and goes along them by
  share of that length, so growing, the flare, the fades, stopping short and the arrowhead work as on
  any pointer, and `pointAlong` follows the same measure. A list with no cubics draws in the same
  16 pieces with the same values and the same path in the shader as before, so the Tanakh's and the
  AI Act's pointers draw as they did. To stay within the 16 attributes WebGL 2 promises, the four
  on/off inputs share one attribute, and a line's state is two: how far it has grown and its
  opacity, for it and for the copy fading out; then where it starts, its arrowhead's strength and
  whether it stays bright. `arrowAtEnd` gives that strength at rest, and `set` replaces it. A head
  is the same length along any line: a bow's is shortened along its straight line where it comes
  in steeply, while along cubics the line is measured by its own length, so no shortening is
  needed. The engine knows no least bow: the siddur works out each hop's middle itself.
- **Tests** check behavior: the hop order of a line, the states and opacities at a position, that
  scrubbing past hops plays each of them, that a gesture pauses, the camera box; that the spline
  goes through every stop and middle with no corner and no jump in how sharply it turns, and that
  the pace reaches each stop on time with no jump in speed. On the real map, a hop and a bowed
  References line are drawn where `pointAlong` says. Layout states for the bar on a phone sideways,
  upright and on a desktop.

## Settled after a builder's read (my calls)

- **Order of work.** One PR. First the Tanakh's map apart from its tools, with no change to the
  Tanakh page; then a bare gray page at `/siddur/`, passing every test a page must; then playback;
  the camera last, since it moves only for a reader who has zoomed in.
- **The hops as pointers.** All 339 hops go to the pointer renderer once, none of them shown at
  rest (it already takes a count shown at rest); the player sets the live ones each frame. So nothing hop-shaped is drawn faintly at rest.
- **Reduced motion.** Playback steps from place to place with nothing moving between, and the camera
  goes straight to its target.
- **Everything follows from the position.** Which verses are heard, in focus or not yet, and which
  hops show at what opacity, are worked out from the position, so going back un-hears
  verses. A verse heard in two parts keeps the color of the first, as in #771.
- **Catch-up.** Scrubbing plays the hops passed in order, faster the further behind it is, so that
  any jump, even start to end, is caught up within about a second and a half.
- **The camera box** pads for the bar, the caption and the notch. Hodu's box is most of the
  Tanakh, so the camera sits far out for it; that is the picture of Hodu.
- **The data file** carries, for each line, which of its opening words are marked, as the
  generator works them out; the page does not match words. `at=` is a place number in that file, and
  a new file may move it.
- **The page** is a `TEXT_PAGES` entry in `packages/site` beside Talmud and the others, with its
  share card; issues for it take the `tanakh` label. The ⛶ button's full screen and lock are
  checked in unit tests, not in the browser shots.

## Left to the builder

The exact hop time and catch-up speed, how dim "not heard yet" is, the ⛶ symbol's drawing, where
the caption cuts the Hebrew, and the module and package names.
