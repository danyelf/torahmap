# Siddur: a hop's time depends on how far it goes

**Status: built (issue #795).** The times are Danyel's choice.

## The problem

With every hop taking 0.8 s at 1×, the siddur page crawls between two neighboring verses, a few
pixels apart, and rushes across the map. Danyel asked for two or three hop times by distance, and
a default a little slower overall.

## The design

Three hop times, by the straight distance on the map between the two verses:

| Step | Distance (map units) | Time at 1× | Hops | Mostly |
|---|---|---|---|---|
| Near | under 40 | 0.6 s | 47 | the same chapter (39) |
| Middle | 40 to 600 | 1.0 s | 131 | the same book (110) |
| Far | 600 and over | 1.4 s | 161 | another book (160) |

A verse's square is 6 units wide and the map 3,330. The service takes 6:25 instead of 4:31, so the
average hop is 42% slower.

![The lengths of the hops with the two cuts, and 17 hops from Numbers 28:3 at one time for all and by distance](images/siddur-hop-times/steps.png)

**The cuts.** No hop is between 25 and 43 units long, so the first cut falls in a gap. The second
has no gap to fall in, but it hardly matters: anywhere from 400 to 1,000, the service takes 6:11 to
6:36. Both are distances on the map, so a hop takes the same time at every zoom.

**What stays as it is:**

- The scrubber keeps one notch per place. Its thumb moves faster through near hops.
- The speed button multiplies all three times.
- A seek on the scrubber goes at the speed it did.
- The trail is still five hops long, and the link still holds a place number.

**A cost.** The caption changes at each place, so before a near hop it stays up for 0.6 s, not
0.8 s. Under reduced motion the same goes for the picture.

## How it is built

- **The clock** (`clock.ts`) still counts places, with a fraction while a hop is under way. `tick`
  takes a list with each hop's time in place of the one rate, and uses the time of the hop it is
  in; a frame that reaches a place spends what is left of it on the next hop. No table of cumulative
  times is needed, because nothing asks where the service is at a given second. Seeking gets its own
  least rate, one place per 0.8 s, since it no longer shares one with playing.
- **The hop times** come from a small pure function beside the hops (`hops.ts`), worked out once
  when the page loads.
- **The smoothed speed** (`pace.ts`) takes the hop times as well as the lengths. It matches the
  tip's speed on both sides of a verse per *hop*; with unequal hop times that would leave a jump in
  speed at the verse, of up to 2.3 times. It has to match them per *second*.
- **Tests:** each distance gets its step; playing crosses hops of different times on time, also in
  one long frame; a pause finishes a hop in that hop's time; a seek takes as long as before; the
  tip's speed per second does not jump where a near hop meets a far one.
- The Pace paragraph of `2026-12-19-siddur-design.md` changes with it.

**The pause on big places (#798)** can use the same list: a pause makes the hop that leaves the
place longer, and the smoothed speed holds the tip still for that first part. Nothing for it is
built here.

## Approaches considered

1. **Three steps by distance on the map (chosen).** It follows what the eye sees, which is what
   the complaint is about.
2. **Three steps by the text:** same chapter, same book, another book. No numbers to choose, and it
   agrees with the first on 309 of the 339 hops. It goes wrong where the text and the map part: Exodus
   30:36 to 30:7 is one chapter but 174 units, and a hop to another book can be as short as 177.
3. **A time that grows smoothly with distance.** No cuts, so two hops of nearly the same length
   never differ. But it needs a curve chosen and tuned, where three times are easy to name and
   change, and steps are what Danyel asked for.

The lengths and the picture come from `scripts/siddur/hop-lengths-report.ts`.
