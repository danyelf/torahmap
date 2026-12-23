# Siddur tests on the real map: enough time, and fewer page loads

**Status: built (issue #824).**

## The problem

`draws a hop where pointAlong says` hit the 30-second limit in five CI runs on 2026-12-22, on three
pull requests (#809, #815, #820). The browser tests are a required check, so each failure holds a
merge until a rerun. Two more siddur
tests fail the same way on a busy Mac. Nothing they check is wrong: they run out of time.

The time goes into the first drawing of the map. CI has no graphics card, so the browser draws in
software, and with four tests at once that first drawing takes 4 to 5 seconds on the Mac and longer
on CI. The hop test loads the page four times, so it pays four times.

Seconds on the desktop screen (line 67: phone too) in those five runs and the four reruns:

| Test in `siddur.spec.ts` | Runs | Slowest |
|---|---|---|
| hop test (line 172) | 21.3, 28.4, 28.5, 29.4 passed; 5 stopped at 30 | over 30 |
| pan, zoom and resize (line 67) | all passed | 20.9 |
| after a drag (line 157) | all passed | 12.4 |
| while following (line 147) | all passed | 9.6 |

## The design

1. **A test that draws the real map gets at least 60 seconds**, up from 30. The `test` in
   `test/browser/fakeMap.ts`, which chooses the real map or the fake one, sets it. This is the fix.
   Tests on the fake map still stop at 30, and the loading suite, which shares that `test`, keeps
   its own 180.
2. **The hop test loads the page once** and moves the scrubber to each of its four positions. The
   tests ask for reduced motion, under which the scrubber jumps straight to a stop. Its four
   checks stay as they are. This gives the slowest test room under the new limit and shortens
   every run.

## Measured

A throwaway version on the Mac, each test six times, twelve at once (far busier than CI):

| | Failed | Hop test took |
|---|---|---|
| Limit 30 s, as now | 11 of 18 | 29 to 33 s, 5 of 6 stopped by the limit |
| Limit 60 s | 1 of 18 | 33 to 46 s |
| Limit 60 s, page loaded once | 0 of 6 | 25 to 32 s |

With four at once, as on CI, loading once took 6 to 16 s against 11 to 21 s. The scrubbed version
gave the same answers at all four positions in every run.

The one failure at 60 s was `after a drag` running out of a separate 5-second wait, with the
machine's load average near 100. It did not recur in 24 more runs, so that wait stays.

On CI, the pull request's first run took 16.6 s for the hop test, with both changes in.

## Approaches

| | Buys | Costs |
|---|---|---|
| **Longer limit for real-map tests, and one load (chosen)** | all three tests fixed, with the most room; tests on the fake map still fail at 30 s | a rule in code the loading suite shares, which must leave its longer limit alone |
| Longer limit for the whole layout suite, and one load | the same, in one line of config | any test that truly hangs fails 30 s later |
| Longer limit only | one line, all three fixed | the hop test keeps using most of the limit on a slow runner |
| One load only | a faster test | too little room at 30 s; the other two still fail on a busy Mac |
| Retry failed tests | no change to tests | hides real failures, and repeats a 30 s test |

## Left out

`talmud-goto-completing` and `talmud-goto-panel` also hit 30 seconds in two of these runs. They
draw no real map, so this does not cover them; `talmud-goto-completing` has its own issue, #826.
