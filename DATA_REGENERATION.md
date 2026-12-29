# Data Regeneration Guide

Most data comes from [Sefaria](https://www.sefaria.org/):

- **Verse texts**: the Sefaria export bucket, `gs://sefaria-export`
- **Structure data**: chapter lengths counted from the downloaded Hebrew texts, and the book each counts as in the traditional 24; that list and the layout block are kept by hand in `scripts/fetch-tanakh-structure.js`
- **Commentary links**: Sefaria Links CSV exports, from the same bucket

Everything below reads from the bucket, which needs no credentials. The
[Sefaria-Export](https://github.com/Sefaria/Sefaria-Export) git repository holds
only an index (`books.json`) and some helper scripts, so the
`raw.githubusercontent.com` URLs that other instructions point at return 404 —
do not follow them.

The Hebrew lexeme index behind meanings-mode search comes from the
[ETCBC BHSA](https://github.com/ETCBC/bhsa) database instead.

Every source named here but the siddur's, whose page has no Credits tab, is also
credited in the app, in the Credits tab of the help modal. The month each was
collected comes from the map's `apps/<map>/src/collected.json`. The scripts
that download on their own write it:
`download-texts.sh`, the commentary `refresh.sh`, the Talmud's
`verify-coverage.ts` and the siddur's `download.sh`. **For a source you take by
hand, record the date yourself:**

```bash
node scripts/stamp-collected.ts <map> <source> [YYYY-MM-DD]   # date defaults to today
```

It refuses a source the map's file does not already list.

## Verse Texts

```bash
# Download all verse texts (~10MB)
bash scripts/download-texts.sh

# Bundle verse texts into single file (required after downloading)
pnpm exec tsx scripts/bundle-texts.ts
```

The download records both editions' dates.

### Which editions

Both editions are named explicitly in `scripts/download-texts.sh`, which also
explains why we don't use Sefaria's `merged` files.

| Language | Edition | License |
|---|---|---|
| Hebrew | Miqra according to the Masorah | CC BY-SA |
| English | THE JPS TANAKH: Gender-Sensitive Edition | CC BY-NC |

Do not take Sefaria's merged English: it is three different JPS editions
stitched together at invisible seams, with a Portuguese translation sitting in
the pool as an eligible candidate.

Because the edition is pinned, `scripts/bundle-texts.ts` checks each downloaded
file's `versionTitle` against the expected name and stops the build if it does
not match. If you want to change editions, change the names in both files. The
bucket strips the colon out of filenames, so the English download URL says
`THE JPS TANAKH Gender-Sensitive Edition` while the name inside the file keeps
it — the two files differ on purpose.

Switching the English edition changes search results, since the English index is
built from this text at load time. Saved search links will not mean the same
thing afterwards.

## Structure Data

```bash
# Regenerate structure from the downloaded Hebrew texts (run the Verse Texts step first)
node scripts/fetch-tanakh-structure.js > public/data/tanakh-structure.json
```

The verse counts have no credit row of their own, so there is no date to
update here.

## Hebrew Lexeme Index

Root-mode search needs to know which dictionary word each written form can be.
That comes from the ETCBC BHSA database, read through Text-Fabric. Which words
share a root comes from BDB's lexical index, a clone of
github.com/openscriptures/HebrewLexicon in `~/data/torahmap/tanakh/HebrewLexicon`.

The four files live in `public/data/search/`, and
**[public/data/search/README.md](public/data/search/README.md)** is the full
account: where BHSA comes from, what each file holds, and how to set up
Text-Fabric the first time. Once that setup is done:

```bash
.venv/bin/python scripts/search/generate-lexeme-index.py
```

If Text-Fabric downloaded BHSA afresh, run `node scripts/stamp-collected.ts tanakh bhsa`;
if you pulled a newer lexical index, `node scripts/stamp-collected.ts tanakh bdb`.

Afterwards, check what the new index can name:

```bash
pnpm report:click-resolution
```

It walks every word of every verse, asks which dictionary word each one is in
its verse, and prints the split against the baseline in
`scripts/search/click-resolution.json`. A regeneration that quietly drops a part
of speech shows up here as a share that moved and nowhere else. When the move is
one you meant, re-record it with `--save` and commit the baseline alongside the
index.

## English Alignment

`public/data/search/english-alignment.json` says which English words each Hebrew word of a verse
becomes in the translation shown, so a mark in one language is carried to the other. Claude pairs
them, four verses at a time: Opus 5.5 at high effort for poetry, prophecy and the Aramaic of Daniel
and Ezra, Haiku 5.5 for the rest. Which books are which kind is in `scripts/alignment/kinds.ts`.
Run it again when either text changes, or how the app divides a verse into words does; a test
fails when the file no longer fits the texts.

```bash
node scripts/alignment/align.ts haiku   # about two hours; a rerun asks only for what is missing
node scripts/alignment/kinds.ts poetry prophecy Aramaic > hard.json
node scripts/alignment/align.ts opus@high hard.json
node scripts/alignment/write.ts opus@high haiku   # each passage from the first model with a reply
```

`align.ts` goes through `claude -p`, so it spends the Claude subscription (about $20 for Haiku and
about $108 for Opus at list price) and needs `claude` signed in. It keeps every reply in
`~/data/torahmap/alignment/<model>/`: **move those folders aside first when a text has changed**, or
the old replies are used again.

To try another model or prompt, pair the 100 pilot verses and score them against the answers judged
by hand; `compare.ts` beside it says what each model spent:

```bash
node scripts/alignment/align.ts sonnet@high scripts/alignment/pilot-passages.json
node scripts/alignment/score.ts scripts/alignment/pilot-passages.json scripts/alignment/pilot-judged.json sonnet@high
```

After a full run, `node scripts/alignment/spotcheck.ts sonnet@high opus@high haiku` has Sonnet check
100 other verses, as `write.ts` would ship them, and writes its report to
`scripts/alignment/spotcheck/`. Delete that run's `.json` there first, or the old verdicts are used.

## Haftarah Readings

Which passage is read on which occasion comes from hebcal's leyning tables,
vendored as three files in `data/overlays/haftarah/hebcal/`.
**[data/overlays/haftarah/hebcal/README.md](data/overlays/haftarah/hebcal/README.md)**
is the full account: the
commit they were taken from, how to read an entry, and the curl commands that
refresh them. Once the files are refreshed:

```bash
pnpm exec tsx scripts/overlays/haftarah/generate.ts
```

Then run `node scripts/stamp-collected.ts tanakh hebcal`.

The names are not hebcal's, and they live in `data/overlays/haftarah/names.json`
rather
than in the generator: the 54 portions in reading order, then the 29 occasions,
each with the key to find it under in the leyning tables. Edit that file to
change a label; the generator refuses to run on a blank name, an unknown
category or a duplicate, and says which row is at fault.

The portion names come from Sefaria, out of the Parasha structure in its schema
export — `schemas/Genesis.json` and the other four books, under
`https://storage.googleapis.com/sefaria-export/`. Only three rows need to say
what hebcal calls the portion, because everywhere else the two agree. The
occasion names are our own; no source publishes a canonical list of them.

Expect the tests to speak up. `apps/tanakh/test/unit/overlays/haftarah-data.test.ts` pins
several readings by name, so if hebcal has changed its mind about one of them
the test fails and tells you which. That is the intended way to find out;
decide whether to follow the change before editing the test to match.

## Echoes

```bash
pnpm generate:echoes   # writes public/data/overlays/echoes/echoes.json
pnpm report:echoes     # pairs at each length of phrase, and the famous parallels
```

The echoes are computed from the bundled verse texts, so rerun the generator
whenever `all-texts.json` changes. How verses are paired is in `scripts/overlays/echoes/echoes.ts`;
`formulas-report.ts` there lists the phrases found in many verses.

## Text Dating Data

```bash
# Regenerate text dating data (requires data/text-dating-source.json)
pnpm generate:text-dating
```

This reads the hand-curated ranges in `data/text-dating-source.json` rather than
fetching anything, so it does not change when the Wikipedia article behind those
ranges was last consulted. Run `node scripts/stamp-collected.ts tanakh text-dating-wikipedia`
only if you actually revisit the article.

## Commentary Counts

### Refreshing

```bash
scripts/overlays/commentary/refresh.sh
```

That is the whole procedure. Everything this overlay downloads lives under
`data/overlays/commentary/`, and what it produces lives under
`public/data/overlays/commentary/`. The script asks the bucket how many files
the export has, downloads any that are missing or stale into `sefaria-links/`,
fetches Sefaria's index of the library to `sefaria-index.json`, regenerates
`counts.json`, and prints what moved. Pass `--force` to re-download files that
are already present.

Sefaria re-exports on the 1st of each month, and the script prints the export
date it found, so there is nothing to gain by running this more than monthly.

The script records the export's date, not the run's, as the date the Credits tab
shows.

The CSVs total about 650MB and the index is 4MB. Both live under `data/` and
both are gitignored, so a fresh clone downloads all of it; a second run
re-downloads only the CSVs that changed, and always re-fetches the index, which
is small and has to describe the same library the links describe.

### Do not hardcode the file count

The export has seventeen files today and had thirteen (`links0`–`links12`) for
a long time before that, so the count moves. A loop over a fixed range fetches
a partial corpus as soon as it grows — and that still processes cleanly and
produces a counts file that looks entirely normal.

It is not normal. The CSVs are split alphabetically by source text, so the
missing files are a coherent slice of the library rather than a random sample.
Stopping at `links12` drops Kabbalah counts in Psalms by 87% while barely
touching Genesis, because the Zohar sorts near the end of the alphabet. Nothing
in the output says so.

This is why the script discovers the count instead of assuming it. If you fetch
the files by hand, count them first.

### Checking the result is sane

```bash
python3 scripts/overlays/commentary/verify-against-sefaria.py
```

Samples verses against Sefaria's live site and reports how close the counts
are; read its own docstring for what a healthy result looks like and what an
outlier means.

If the counts run *above* the site — 7% to 47% high, varying verse by verse in
a way nothing seems to explain — suspect commentaries being counted under the
shelf they are filed on rather than as commentaries. Sefaria's Mishnah figure
for Genesis 1:1 is 4; counting by shelf gives 64, of which 63 are commentaries
on Pirkei Avot. `resolve_shelf()` reads each text's category out of Sefaria's
index to keep them apart.

### What the generator does

Two functions in `scripts/overlays/commentary/process_sefaria_links.py` carry
all the judgment, and their docstrings are the full account: `resolve_shelf()`
decides what a work actually is — a commentary is filed under the shelf of
whatever it comments on, not under "Commentary" — and `link_bucket()` decides
whether a link is commentary on the verse or a citation of it in passing. Read
both, `commentator_of()` for which commentator a link is from and whether it
is their comment, and `parse_verse_refs()` for how a range of verses is
counted, before changing anything here.

`REAL_NOTE_COUNTS` in the same file lists the places where the export links
notes that Sefaria's site does not have. The generator prints what each
correction did; act on a line that says to delete one or to check a name.

### Read the totals it prints

The generator prints how many links landed in each category, and names any
category that got none. This is worth a glance every refresh. `Commentary` sat
in the category list for months with zero links in it, because every commentary
was arriving under the Tanakh label and being thrown away, and nothing said so.
It also prints how many verses and books each commentator comments on.

### Data staleness

Our counts trail Sefaria's live site by however long it has been since the last
monthly export, plus however long since we last ran the refresh. That is an
accepted trade for fast, offline-capable data.

The gap is not negligible. Between the January 2026 and September 2026 exports
the total link count grew 24%, unevenly: Jewish Thought more than doubled while
Midrash grew 22%. The shape of the heatmap moves, not just its scale.

## Talmud Texts

The Talmud's text is Sefaria's William Davidson Edition of the Bavli (the Koren
Noé edition's Aramaic, `merged.json`), from the same Sefaria bucket. Its source
lives outside the checkout, in `~/data/torahmap/talmud/raw/`.
`data/talmud/coverage-report.json` says which tractates passed and so which the bundle builds.

```bash
# Download each tractate's text, English, chapter boundaries and cited verses (~99MB), and check them
pnpm exec tsx scripts/talmud/verify-coverage.ts
# Build public/data/talmud/
pnpm exec tsx scripts/talmud/bundle.ts
```

The download keeps what is already on disk; `--force` fetches it again. It
records the date of whichever editions it actually downloaded.

The popup shows Davidson's text with its points and punctuation and without its
tags (`texts/`, one file per tractate). Search reads the same text without
points (`search.json`), one file for every tractate, which only a search
downloads. The two files carry the same words; they are apart because a reader
opening one tractate needs a fifth of a megabyte, compressed, and search needs
every tractate at once.

Which segments are Mishnah comes from Davidson's markers
(`scripts/talmud/markers.ts`): a segment opening on מתני׳ or on bold words
starts a Mishnah, as does the one after a chapter's closing line, and one
opening on גמ׳ starts the Gemara.

One thing still comes from the Wikisource edition of the Bavli: which Tanakh
verse a quotation is from. Davidson quotes a verse in ״…״ but never names it;
Wikisource names it in brackets, (תהלים לו, ז), and divides the text segment
for segment as Davidson does. The bundle reads the verses each Wikisource
segment names and places each on the words of the same Davidson segment that
quote it, or else shows Wikisource's reference there, small (`quoteFinder`,
`scripts/talmud/citations.ts`, says how). The bundle prints how many were placed
each way.

The bundle also writes `verses.json`: for each verse of the Tanakh, the segments whose Hebrew or
English cites it, which the Tanakh map's Babylonian Talmud overlay reads.

The popup's English is the William Davidson English (`english.json`), segment
for segment with the Hebrew; the bundle fails if its shape differs. It ships
apart from the Hebrew, in `english/`, one file per tractate, which only a reader
showing English downloads. Its HTML becomes plain text with `*` around bold and
`_` around italic (`scripts/talmud/english.ts`), and the bundle fails on a tag it
does not know or one left open. Hadran lines get none.

### Talmud word forms

Sefaria's word-form table, which maps a written form to Jastrow headwords, is
in its database dump (2.6 GB compressed; the two collections read are 430 MB). Nothing
shipped is built from it yet; `scripts/talmud/word-forms-report.ts` measures
how much of `search.json` it covers.

```bash
mkdir -p ~/data/torahmap/talmud/raw/sefaria-dump && cd ~/data/torahmap/talmud/raw/sefaria-dump
curl -O https://storage.googleapis.com/sefaria-mongo-backup/dump_small.tar.gz
tar -xzf dump_small.tar.gz ./dump/sefaria/word_form.bson ./dump/sefaria/lexicon_entry.bson
cd - && pnpm exec tsx scripts/talmud/word-forms-report.ts
```

`scripts/talmud/model-pilot.ts` reads the same two files for the model pilot in
the word search plan; its header gives the steps. `scripts/talmud/model-answer.ts` sends
its batches to the model through `claude -p`.

## Siddur

The siddur's page plays one file, `public/data/siddur/shabbat-morning.json`: the words of the
Shabbat morning service, and each line of it that quotes the Tanakh, with the places it quotes in
the order said.

```bash
bash scripts/siddur/download.sh        # the siddur's Hebrew, to data/siddur/siddur-daat.json
node scripts/siddur/generate.ts        # builds the file
```

The generator reads four sources:

- **The links** between the siddur and the Tanakh, from the export that
  `scripts/overlays/commentary/refresh.sh` downloads; run that first in a fresh clone.
- **The siddur's Hebrew**: *Daat Siddur Ashkenaz* (public domain, from
  [Daat](http://www.daat.ac.il/daat/sidurim/tohen3.htm)), in the same Sefaria bucket. Why this
  edition is in `download.sh`. It records the edition's date.
- **`all-texts.json`**, so rerun it when the verse texts change.
- **The liturgy map's `shabbat/texts.json`**: the scrolling words break where its squares end, so rerun
  it when that changes.

Which sections are said, in what order and in which part of the service is kept by hand in
`scripts/siddur/sections.txt`; the generator stops at a section that file does not list. The file also
names the words that quote a verse where the generator finds others or none; it stops at such an
entry whose line, verse or words are not there. How a
place is found in a line's words, and so the order, is in `scripts/siddur/words.ts`. The generator
prints how many places it did not find; those go last in their line, so a count that jumps means
the order needs reading.

## AI Act

The AI Act is parsed from its EUR-Lex pages in `experiments/eu-ai-act/`: `parse.py`
writes `ai-act.json` and `refs.py` writes `refs.json`; its README says how. The app
reads neither; it reads what the bundler makes of them. When you save the pages
afresh, run `node scripts/stamp-collected.ts euaiact eur-lex`.

```bash
# Build public/data/euaiact/
python3 -I scripts/euaiact/bundle.py
```

An empty `git diff` after regenerating means nothing changed.
