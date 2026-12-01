# Collection dates written by the scripts that fetch the data

Status: design, waiting on Danyel.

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

## Approaches

**A. One dates file, read when the site is built (my pick).** A checked-in JSON file maps each
source to the date it was taken. The credits read their date from it instead of typing it, and
each fetching script rewrites its own entry when it downloads. Sources taken by hand keep a
hand-written entry in the same file. The dates ship inside the built page, so the About panel
stays as it is: no download when it opens. This also removes the doubled Talmud date.

**B. The issue's version: the same file, fetched by the About panel when it opens.** It shows the
same dates as A. Since every push to main rebuilds and redeploys, reading the file at build time
is never staler than fetching it, and the panel would have to wait on a download and handle it
failing. Nothing gained for that cost.

**C. Keep the typed strings and add a check.** For example, the pre-commit hook fails when a data
file changes without its date changing. It needs to know which files belong to which credit, and
it fires on every regeneration that fetches nothing (an echoes rebuild, a refactor), which is
exactly the git-date confusion the original credits design rejected.

**D. Stamp the date inside each data file.** The panel would have to download `counts.json` or
the 7 MB of search data just to show a month. Ruled out.

## The design (approach A)

- **The file**: `data/collected.json`, an object from a short source key (`hebrew-text`,
  `english-text`, `bhsa`, `hebcal`, `sefaria-links`, `text-dating-wikipedia`, `talmud-texts`,
  `wikisource-talmud`, `sefaria-topics`, `eur-lex`, `ieeevis-program`) to a date `YYYY-MM-DD`.
  One file for the four maps, because the maps share sources (Sefaria) and one script to write
  it. The credit shows month and year as now; the day is kept because the export date is known
  to the day.
- **The credit**: `collected` keeps its type. Each declaration reads `collected:
  collectedOn('bhsa')`, one small function in `packages/shell/src/credits.ts` that looks the key
  up in the JSON and formats "September 2026". A key missing from the file is a type error, so a
  credit cannot ask for a date nobody records.
- **The writer**: one script, `scripts/stamp-collected.ts <key> [date]`, which sets the entry and
  keeps the file sorted. Without a date it writes today. Run as `node
  scripts/stamp-collected.ts` from bash, Python and TypeScript alike, so the JSON is written in
  one place.
- **Who calls it**:
  - `download-texts.sh`: both text keys, after a successful download.
  - `refresh.sh`: `sefaria-links`, with the export date it already reads from the bucket, which
    is what the panel claims today ("the date of the export rather than of the run").
  - `verify-coverage.ts`: the two Talmud text keys, only when it actually downloaded a file (a
    run that finds everything on disk took nothing new).
  - Everything else is stamped by hand with the same script, and `DATA_REGENERATION.md` says so
    beside each of those commands, in place of today's "set the `collected` date in file X".
- **The seed**: the file starts with today's typed months, as the first of that month, since
  re-fetching 270 MB of BHSA and 650 MB of link CSVs to earn a true date is not worth it. Each
  date becomes exact the next time its source is fetched.
- **Tests**: `collectedOn` formats a date as month and year; the stamp script sets one key and
  leaves the others alone. No test of the shipped dates themselves.

## Left to the builder

- Exact key names.
- Whether `generate-lexeme-index.py` can tell that Text-Fabric downloaded (and so stamp `bhsa`),
  or whether BHSA stays stamped by hand. Its version is pinned to 2021, so a re-download brings
  the same data; by-hand is acceptable.
- Rewording the Credit field's doc comment and the `DATA_REGENERATION.md` paragraph that explains
  why dates are typed by hand.

## Questions for Danyel

1. Read the dates when the site is built (A), or fetch them when the panel opens as the issue
   said (B)? I recommend A.
2. Turn the hebcal curl commands into a script so it can stamp its own date, or leave them by
   hand? I recommend leaving them: they are three files refreshed perhaps once a year.
