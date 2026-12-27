# Data files that don't load: did the reader leave, or did the connection fail?

**Status: approved 2026-12-27; the query is built and has been run; the retry is Danyel's to decide (issue #828).**

## The problem

About 6% of visits to torahmap.org log at least one "Failed to load" (90 days to 2026-12-21, from
#803). Many may be readers leaving while files were still loading. A retry would do nothing for
them, and would help a reader whose connection dropped. The error doesn't say which it was.

## What I found

The page already sends `visit_end` when it is hidden or left. So the two cases already look
different in the data we have:

![The order events arrive in](2026-12-27-files-that-dont-load/order.png)

I tried links, reloads, closed tabs and dropped connections in Chromium 156, Firefox 157 and
WebKit 27.2, three times each ([leaving.ts](2026-12-27-files-that-dont-load/leaving.ts)):

- **Following a link or reloading** fails the downloads, right beside the page's leaving event.
- **Closing the tab** sent no failure in any browser. So those readers are not in the 6%.
- **A flag set when the page closes would be wrong.** Firefox and WebKit report the failure before
  `pagehide`. `beforeunload` comes earlier, but WebKit skipped it on links to another site.

The first `visit_end` recorded is from 2026-11-25, so there are 32 days of data.

## Approaches

| | What it takes | What it gives |
|---|---|---|
| **A. A saved query (recommended)** | one `.sql` file; the page is unchanged | an answer now, from the weeks already recorded, to the nearest second |
| B. The page says so itself | hold each failure for a second, and send it with "leaving: yes" if the page goes | exact, but new code in the page and weeks of waiting |
| C. Add a retry now, without counting | a few lines in `loadFile` | helps real failures, but we never learn how many there were |

B is worth building only if A leaves too many visits undecided.

## The design

Add `scripts/telemetry/failed-loads.sql`. The existing report scripts pick it up. It puts each
visit that had a failure in one group, comparing its first failure with its last `visit_end`:

| Group | Rule | Meaning |
|---|---|---|
| `leaving` | within 1 second of each other | the reader left; a retry can't help |
| `stayed` | `visit_end` more than 1 second later | a real failure; a retry might help |
| `hidden` | `visit_end` more than 1 second earlier | failed in the background, such as on a locked phone |
| `no_end` | no `visit_end` | can't tell |
| `no_map` | the first file failed, so the page never began sending `visit_end` | can't tell; the reader saw no map |

It also gives the number of all visits in the same period, for the percentage. It leaves out the
`403` errors, which #803 found are probably a bot.

Limits: a reader who leaves within a second of a real failure counts as `leaving`. One who gives up
after two seconds counts as `stayed`, which is right. A page that fails while hidden and is closed
later also counts as `stayed`, since its last `visit_end` is the closing one.

## The numbers

torahmap.org, the 32 days to 2026-12-27. Cloudflare keeps only a sample of the rows and gives each a
weight; "recorded" is the visits in the sample, "estimated" is what the query prints.

| | Recorded | Estimated |
|---|---|---|
| all visits | 422 | 504 |
| `leaving` | 4 | 9 |
| `stayed` | 4 | 5 |
| `hidden` | 0 | 0 |
| `no_end` | 9 | 18 |
| `no_map` | 6 | 6 |

- **`stayed` is about 1% of visits, and may be no readers at all.** Three of the four are Chrome 143
  on Linux, all on 2026-12-23. All four recorded visits from that browser had a failure, so it is
  probably automated. The fourth is an iPhone that left after two seconds.
- **`no_end` is partly the sampling.** Seven of its nine visits have rows missing, and `visit_end` may
  be among them.
- **`no_map` is the worst failure**, and the data can't say whether those readers were leaving.

## Deciding on the retry

Danyel decides once the numbers are in; no threshold is set beforehand. A retry would be its own
small change.

## Testing

`test/telemetryReport.test.ts` already covers every saved query's place in the report. The grouping
was checked in DuckDB on made-up visits, one or more for each group.

## Not checked

- **Safari itself, and phones.** WebKit from Playwright is Safari's engine, not Safari.
- **Rows that arrive late.** Times are when the Worker received the event, so a slow connection could
  put a leaving reader's two events more than a second apart.
