# Collection dates written by the scripts that fetch the data

Status: approved 2026-12-01 and built. BHSA stays stamped by hand: Text-Fabric's pinned 2021 version brings the same data on a re-download.

## The problem

The Credits list in the About panel says when each source was last taken ("Collected
September 2026"). Those dates are strings typed beside each credit, in twelve places across the
four maps: `apps/*/src/site.ts`, the Haftarah, References and Text dating overlays, the BHSA
credit in `apps/tanakh/src/search/index.ts`, and the Talmud's Dating and Rabbis overlays (which
type the same Sefaria-topics date twice). `DATA_REGENERATION.md` asks whoever refreshes a source
to edit the string. Nothing checks it, so a refresh that forgets leaves the panel showing an old
date.

## What I found that changes the issue's plan

The issue proposed having five generators write the date. Most of them are the wrong place,
because a generator usually re-processes files that were fetched earlier, or fetched by hand:

| Credit | What actually takes the data | Can a script know the date? |
|---|---|---|
| Hebrew and English texts | `scripts/download-texts.sh` | Yes, when it downloads |
| BHSA | Text-Fabric, on the first run of `generate-lexeme-index.py`; later runs reuse its copy | Only on that first download |
| Hebcal leyning tables | curl commands in `data/overlays/haftarah/hebcal/README.md`, run by hand | Not today |
| Sefaria link exports | `scripts/overlays/commentary/refresh.sh` | Yes: it already prints the export's date |
| Wikipedia, "Dating the Bible" | a person reading the article | No |
| Talmud texts (Davidson Hebrew and English, Wikisource) | `scripts/talmud/verify-coverage.ts`, which keeps what is on disk | Yes, when it downloads |
| Sefaria topics (Talmud Dating and Rabbis) | the Sefaria database dump, unpacked by hand | No |
| EUR-Lex | pages saved by hand into `experiments/eu-ai-act/` | No |
| IEEE VIS program | a separate project, `ieeevis-scrape`, whose output is copied in | No |

`haftarah/generate.ts` and `fetch-tanakh-structure.js`, both on the issue's list, fetch nothing;
the structure file has no credit at all. So the date has to come from the step that fetches, and
for about half the sources that step is a person.

## Decided on the first round

- The dates are read when the site is built, so they ship inside the page and the About panel
  downloads nothing when it opens.
- The hebcal curl commands stay by hand; whoever runs them stamps the date by hand.
- **Each map keeps its own dates.** The first draft had one `data/collected.json` for all four
  maps. Danyel's concern: one record shared by sources as different as BHSA, EUR-Lex and the VIS
  program ties the maps together for no reason. Each map's sources are its own; the only overlap
  is that Tanakh and Talmud both take things from Sefaria, and those are different exports
  (links vs. topics and texts) taken at different times, so nothing needs to be shared.

## Approaches for where each map keeps its dates

**A. A dates file beside each map's code (my pick).** `apps/<map>/src/collected.json`, holding
only that map's sources. The map's credits read their dates from it. Refreshing a Tanakh source
touches only Tanakh files.

**B. Keep the typed strings in each credit, and have the fetching scripts rewrite them.** No new
file, but the scripts would edit TypeScript source by pattern-matching a string, and the Talmud
date is typed twice (Dating and Rabbis overlays), so the script would have to find both. Fragile.

**C. Keep the typed strings and change nothing but `DATA_REGENERATION.md`.** Each map already
keeps its own dates this way. It leaves the issue's actual problem: nothing writes the date when
the data is fetched, and a refresh that forgets leaves the panel wrong.

## The design (approach A)

- **The files**: one per map, `apps/tanakh/src/collected.json`, `apps/talmud/src/collected.json`,
  `apps/euaiact/src/collected.json`, `apps/ieeevis/src/collected.json`. Each is an object from a
  short source key to a date `YYYY-MM-DD`:
  - Tanakh: `hebrew-text`, `english-text`, `bhsa`, `hebcal`, `sefaria-links`,
    `text-dating-wikipedia`.
  - Talmud: `talmud-texts`, `wikisource-talmud`, `sefaria-topics`.
  - EU AI Act: `eur-lex`.
  - IEEE VIS: `ieeevis-program`.
  The credit shows month and year as now; the day is kept because the Sefaria export date is
  known to the day.
- **The credit**: `collected` keeps its type. Each map has a two-line `collectedOn(key)` that
  imports its own JSON and hands it to one shared formatter in `packages/shell/src/credits.ts`
  ("September 2026"). The key's type comes from that map's JSON, so a Tanakh credit cannot ask
  for a Talmud date, and a missing key is a type error. The doubled Talmud date becomes one
  entry read twice.
- **The writer**: one script, `scripts/stamp-collected.ts <map> <key> [date]`, which sets the
  entry in that map's file and keeps it sorted. Without a date it writes today. Run as `node
  scripts/stamp-collected.ts` from bash, Python and TypeScript alike, so the JSON is written in
  one place. It refuses a key the map's file doesn't already have, so a typo can't add a source.
- **Who calls it**:
  - `download-texts.sh`: `tanakh hebrew-text` and `tanakh english-text`, after a successful
    download.
  - `refresh.sh`: `tanakh sefaria-links`, with the export date it already reads from the bucket,
    which is what the panel claims today ("the date of the export rather than of the run").
  - `verify-coverage.ts`: `talmud talmud-texts` and `talmud wikisource-talmud`, only when it
    actually downloaded a file (a run that finds everything on disk took nothing new).
  - Everything else, hebcal included, is stamped by hand with the same script, and
    `DATA_REGENERATION.md` says so beside each of those commands, in place of today's "set the
    `collected` date in file X".
- **The seed**: each file starts with today's typed months, as the first of that month, since
  re-fetching 270 MB of BHSA and 650 MB of link CSVs to earn a true date is not worth it. Each
  date becomes exact the next time its source is fetched.
- **Tests**: the formatter turns a date into month and year; the stamp script sets one key in one
  map's file and leaves the other keys and the other maps' files alone. No test of the shipped
  dates themselves.

## Left to the builder

- Exact key names.
- Whether `generate-lexeme-index.py` can tell that Text-Fabric downloaded (and so stamp `bhsa`),
  or whether BHSA stays stamped by hand. Its version is pinned to 2021, so a re-download brings
  the same data; by-hand is acceptable.
- Rewording the Credit field's doc comment and the `DATA_REGENERATION.md` paragraph that explains
  why dates are typed by hand.
