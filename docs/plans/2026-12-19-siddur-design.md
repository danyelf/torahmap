# Siddur: a service played on the Tanakh map

Status: design, for approval (issue #762). It replaces the story that #771 built; #771 is closed
unmerged and kept as a reference.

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
  `shabbat-morning.json`: 209 lines of the service, each with its part, section, opening Hebrew
  and the verses it quotes. It handles the lines left out, a whole chapter linked to one line, and
  the Akedah as one block. 391 hops in all: 155 lines are one place, Hodu is 19, one line is 47.
- **The colors.** Six parts, each on a ramp of hue and lightness (`liturgy/colors.ts`).
- **The look of a hop.** The hop just made is bright, the one before it fades, older ones go;
  this design grows that into the snake below. A hop already drawn eases to a new opacity without being drawn again (its change to
  `packages/engine/src/pointers.ts`). Hops are #766's curved one-way lines with an arrowhead at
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

1. **A slim page of its own** (chosen). `/siddur/` with its own entry script, built on the engine
   and on a map view pulled out of `createApp` (below). It owns one state, where in the service it
   is. Nothing else bends for it. Cost: the map view has to come out of `createApp` first.
2. **A third mode of the app.** `createApp` gets a "player" mode beside explore and story. Free
   camera, loading and links, but it is #771's problem again in a bigger file: player branches
   through code made for panels and stories.
3. **A play bar on the Liturgy overlay.** The least new structure, but an overlay cannot drive the
   camera or pause on a gesture, so the overlay contract would grow both for one overlay.

## The page

At `/siddur/`, a page beside the Tanakh's in `packages/site`, with its own entry. The link carries
the service and, my call, where in it the reader is (`at=`, a hop number), so a link reopens at
that point; it opens paused there.

The whole Tanakh map, with a bar along the bottom (layout A below, chosen):

- **▶ / ❚❚** at the left.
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
sideways", and the page takes the landscape layout when the phone turns. An iPad gets the ordinary
layout.

## Playback

**What is played.** A hop goes from one place to the next, in the order the service says them:
within a line through each of its places in turn, then on to the first place of the next line. A
place is a run of consecutive verses in one chapter, drawn from its first verse, as in #771. The
player's state is a position in the hops, fractional while a hop is growing.

**Pace.** Every hop takes the same time, about 0.8 s, so the service takes about five minutes;
Hodu takes 15 s.

**Each verse is in one of three states:**

| State | Drawn |
|---|---|
| Not heard yet | The map's dim gray, as a verse the service never quotes |
| The snake's head | The place the newest hop reaches: its part's color as a standout with a bright halo, the brightest thing on the map |
| In the line being said | Its part's color as a standout with a soft halo, the engine's way of keeping a square visible at every zoom. All 19 places of Hodu glow softly while the snake goes through them. |
| Heard already | Its part's color, plain |

A verse the service never quotes looks the same as one not heard yet: watching is how you find out.

**The lines: a snake of three hops.** At step 10, the map shows 7→8 faint, 8→9 brighter, 9→10 at
full strength with its arrowhead, and point 10 bright. Moving on to 11, over one hop's time and
together: 7→8 pulls in from 7 toward 8 like a tail, 8→9 and 9→10 each step down one brightness,
10→11 grows from 10 to its arrowhead, point 10 dims to its line's soft glow (or to heard, if the
line has ended) and point 11 lights up. Only the newest hop has an arrowhead. The aim is a
cinematic snake eating its way through the text: one body moving, never lines flicking on and off.
Scrubbing moves the snake the same way, faster. The lines are #766's curved one-way lines.

**Scrubbing.** Dragging the scrubber pauses playback. The map follows the thumb by playing the
hops it passes, sped up, so the lines bounce through them rather than vanish; dragging back plays
them in reverse. The camera follows them, gliding to fit each hop as it is played, so the reader
always sees where the scrubber has landed. Letting go leaves it paused there.

**The camera.** It pans and zooms as everywhere in Torahmap, at the same zooms, and opens on the
whole map. Any pan or zoom by the reader pauses playback. When playback runs or the scrubber is
dragged, the camera glides,
never jumps, out just far enough to show every place of the line being said and where the next
hop lands; if they are already on screen it does not move. It does this again whenever a hop is
about to leave the screen, and never zooms in by itself. So a reader can zoom into Psalms, press
▶, and watch Pesukei Dezimra close up until a hop goes to Exodus.

**The end.** Playback stops on the last hop; ▶ there starts again from the top.

## The data

The generator moves over from #771, writing `public/data/siddur/shabbat-morning.json`, with two
changes:

- **The order within a line.** Sefaria's links give a line's verses in the Tanakh's order. The
  order said is found in the line's own text: each place is located by where its matched words
  first fall, and the places are sorted by that. Daat writes Hodu as one paragraph with each verse
  in it once, so its order comes out as said (I Chronicles 16:8–36, then Psalms 99:5, 99:9, 78:38,
  40:12 …). A place whose words are not found keeps its Tanakh order after the places that are.
  To measure while building: how many places are not found, and whether a verse found twice in one
  line (or in both I Chronicles 16 and Psalms 105, 96) lands in the right place.
- **The marked-word fix** above: compare words without ו and י, and also as the maqaf joins them.

## How it is built

- **A map view out of `createApp`.** The canvas and its WebGL check, the render context, screen
  density and resizing, the render state, the base colors and the far-out passage look, the
  labels, the lines, the render loop, the camera and its glide, and the map gestures. Both
  `createApp` and the siddur page use it. These are woven through `createApp`
  (`packages/shell/src/main.ts`) as shared variables, so this is the riskiest step;
  `npm run test:browser` and `npm run test:loading` guard the Tanakh page through it. The camera
  fit uses the existing `cameraToFit` and `animateCameraTo`.
- **The siddur page** on that view, the Tanakh's layout, base colors and labels, and its own
  modules: the hops of a service (pure: the file in, the ordered hops out), the picture at a
  position (pure: which verses are in which state, which hops at what opacity), the camera box at
  a position (pure), the player clock (play, pause, scrub, catch-up), and the bar and caption.
- **Depends on #766** for the curved lines and arrowheads, and brings #771's change to the
  pointers with it (a grown line eases to a new opacity). The snake's tail needs one more engine
  setting in `pointers.ts`: where along the line it starts, 0 to 1, the mirror of how far it
  reaches, so a line can pull in from its tail. #773 changes the same file.
- **Tests** check behavior: the hop order of a line, the states and opacities at a position, that
  scrubbing past hops plays each of them, that a gesture pauses, the camera box. Layout states for
  the bar on a phone sideways, upright and on a desktop.

## Settled after a builder's read (my calls)

- **Order of work.** First a PR that only pulls the map view out of `createApp`, with no change to
  the Tanakh page, gated by its browser tests. Then the siddur, built on #766's branch and merged
  after it. If #773 changes `pointers.ts` first, #771's opacity change is rebased onto it.
- **The hops as pointers.** All 391 hops go to the pointer renderer once, none of them shown at
  rest (it already takes a count shown at rest); the player grows the live ones each frame at their
  opacity. So nothing hop-shaped is drawn faintly at rest.
- **Colors through the cross-fade.** Each change of a verse's state goes through the renderer's
  picture cross-fade (`ColorLayer`), as every animated change on the map does; while scrubbing the
  fade is as short as a hop. In-focus verses use the picture's per-verse `standout` and `halo`.
- **Everything follows from the position.** Which verses are heard, in focus or not yet, and which
  hops show at what opacity, are worked out from the position alone, so going back un-hears
  verses. A verse heard in two parts keeps the color of the first, as in #771.
- **Catch-up.** Scrubbing plays the hops passed in order, faster the further behind it is, so that
  any jump, even start to end, is caught up within about a second and a half.
- **The camera box** pads for the bar, the caption and the notch. Hodu's box is most of the
  Tanakh, so the camera sits far out for it; that is the picture of Hodu.
- **The data file** carries, for each line, which of its opening words are marked, as the
  generator works them out; the page does not match words. `at=` is a hop number in that file, and
  a new file may move it.
- **The page** is a `TEXT_PAGES` entry in `packages/site` beside Talmud and the others, with its
  share card; issues for it take the `tanakh` label. The ⛶ button's full screen and lock are
  checked in unit tests, not in the browser shots.

## Left to the builder

The exact hop time and catch-up speed, how dim "not heard yet" is, the ⛶ symbol's drawing, where
the caption cuts the Hebrew, and the module and package names.
