# Siddur: the next verse lights up when the line reaches it

**Status: proposed (issue #789).**

## The problem

On the siddur page the colors fade from one place to the next over the whole hop. Halfway there the
next verse is already half lit, so the eye jumps ahead of the line. Danyel asked for the verse to
light up when the line touches it, or just before.

## The design

The colors hold still for the first 80% of a hop's length and fade over the last 20%, so the
verse is fully lit as the line lands on it.

![Four hops, now and as proposed](images/siddur-light-on-arrival/playing.gif)

Everything that changes at a place changes in that fade: the new verse lights, the rest of its place
and of its line of the service start to glow, and the verse before dims. One verse is bright at a
time, except during the handover.

**Why 20%.** At 1×, on a map fitted to a desktop, the 339 hops give:

| Share of the hop | The fade takes (shortest / middle / longest) | The line is this far off when it starts (middle hop) |
|---|---|---|
| 10% | 0.04 / 0.08 / 0.21 s | 14 px |
| **20%** | **0.09 / 0.16 / 0.31 s** | **28 px** |
| 30% | 0.15 / 0.24 / 0.38 s | 42 px |
| 100% (now) | 0.8 s | 139 px |

At 10% the shortest fades last about three frames, which is a snap. At 30% the light is ahead of the
line again on long hops.

**What stays as it is:**

- Going back plays the same thing in reverse: the verse dims as the line pulls off it.
- A pause ends on a whole place, so it always ends with the verse fully lit.
- A fast scrub, and reduced motion, show whole places as they do today.
- The caption already changes on arrival. It and the light now agree.

## How it is built

`fadeAt` in `apps/siddur/src/picture.ts` returns how far the line is along the hop as the fade. It
returns how far the line is through the last 20% instead, and 0 before that. Nothing else in the code
changes. The tests of `fadeAt` cover: no fade until the last stretch, whole at the place, the same
going back. The sentences on the colors in `2026-12-19-siddur-design.md` change with it.

**With the hop times (#795).** The share is of the hop's length, so it needs no change when hops take
different times: a slower hop gets a slower light. The two can land in either order. **With a pause on
big places (#798)** the line waits at the place, so the place stays lit.

## Approaches considered

![One hop from Numbers to Malachi: now, as proposed, and with the old verse dimming at once](images/siddur-light-on-arrival/one-hop.png)

1. **Fade everything over the end of the hop (proposed).** One line of arithmetic. The verse just
   left stays bright until the line lands.
2. **Dim the old verse as the line leaves it, light the new one as it lands.** Each verse is bright
   only while the line is on it, but no verse is bright mid-hop. It needs a picture in between with
   no current verse, so the squares' colors are built twice per hop.
3. **Fade for a fixed time before landing,** say 0.15 s. The same length of light every time, but
   the fade has to know the hop's time and the speed button: at 4× it would fill most of a hop.

The numbers come from `scripts/siddur/light-numbers.ts` and the pictures from
`scripts/siddur/light-mock.ts`, which plays the page with each choice swapped in.
