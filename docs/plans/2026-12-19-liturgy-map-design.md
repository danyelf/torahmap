# The liturgy map

**Status:** Built. Live at liturgy.torahmap.org and torahmap.org/liturgy/, both private behind Cloudflare Access, as the Talmud is.

A map of the prayer service, one map per kind of day: a weekday, Shabbat, a festival day, the first
day of Rosh Hashanah, and Yom Kippur. The reader picks a day and explores that day alone. Each
square is one sentence of the service, in a fixed place within its day. The map shows the day's
shape: how long each service is, where the piyutim stand apart from the prayers, what the day says
more than once, and what it quotes from the Tanakh.

## What the sketch settled

`experiments/liturgy/render.py` drew every picture on #770. Danyel decided these questions there,
and they hold here:

- **One map per day, read alone.** The days are not shown together, and they may be very different
  lengths: Yom Kippur is about 6,200 squares, a weekday about 1,700.
- **Days.** A weekday (Monday) runs Ma'ariv, Shacharit, Minha. Shabbat runs Kabbalat Shabbat to
  Havdalah. The festival day is the first day of Sukkot falling on a weekday. Rosh Hashanah is its
  first day. Yom Kippur runs Kol Nidrei to Havdalah. The exact sections of each are `DAYS` in
  `scripts/liturgy/build.py`.
- **Text.** The Koren Shalem Siddur and the Koren Rosh Hashana and Yom Kippur machzorim (Ashkenaz),
  from Sefaria's export. Sefaria's cross-links are given up for Koren's cleaner text.
- **A square is a sentence** of the Hebrew, split at sof pasuq, period and colon. In a piyut, each
  half-line (Koren's ` / `) is its own square.
- **Rows.** A prayer is 12 squares wide. A row starts at each paragraph (a piece of four or more
  sentences, or one that follows one), where verse meets prose, and at each stanza of a piyut; a
  refrain of six words or fewer between stanzas counts as verse, though one right after a stanza of
  four or more half-lines still starts a row, as any piece after a paragraph does. A service flows
  down columns of 48 rows and breaks only between paragraphs. A section that does not fit what is
  left of a column starts the next, and one longer than a column is shared out evenly over as few
  columns as hold it (Danyel's choice, for the Leader's Repetition); a column runs past 48 rows only
  for a paragraph that is longer.
- **Leaving out.** A day shows one daily psalm: Monday's on the weekday and Yom Kippur, Thursday's on
  Rosh Hashanah, Shabbat's on Shabbat; Yom Tov, a weekday, shows none. Psalm 104, said on Rosh
  Hodesh, is left out. The Torah reading and haftarah are a small solid placeholder block (two rows
  at Shacharit, one at Minha), not their text, on the days whose services read the Torah. The weekday leaves its reading out, as Danyel chose.
- **Names are Hebrew and English**, set above what they name, as a siddur prints them (Danyel's
  choice after seeing English names beside the columns).
- **Sources.** A sentence quotes a verse when it shares a run of four words with it, after spelling
  is evened out (ketiv and qere, vowel letters, Koren's large letters), plus seven verses matched by
  hand. A quote counts however short a part of its sentence it is (Danyel's choice, after Exodus
  34:6 went unfound inside a long sentence), and a sentence keeps every verse that adds four quoted
  words of its own, the one quoting most first; of parallel verses (Psalms 105 and I Chronicles 16)
  only one.

## Goals

- A page at `/liturgy/` that opens one day's map, with a control to change days.
- The same shell and tools as the other texts: popup, search, overlays, links that name a view.
- Three overlays from the sketch (see Overlays): how often the day repeats a sentence, the part of
  the Tanakh it quotes, and which of the five days it is said on.

## Non-goals

- Comparing days side by side, or keeping a sentence's place from one day to the next.
- Which services or seasons a sentence is said in ("when is this said"), the other days' psalms,
  allusions, the Torah reading's text. Each may come later.
- English. Koren's English is aligned with the Hebrew per piece (a paragraph), not per sentence,
  and Sefaria's pieces are sometimes off by one: a sentence of ברכו showed the rubric before it, and
  a run of piyut half-lines showed one English sentence for four. Danyel dropped it after seeing it
  built.

## Anti-goals

- Animating from one day to another as if squares kept their places. They don't, so a cross-fade
  would show a relationship that isn't there.
- Changing the shell's rendering or camera for this one text. (One camera change was made for every
  text: a link that names no zoom, square or position opens on the fitted view, so a day picked
  with an overlay on opens whole.)

## Approaches

1. **One page; the link names the day; changing days loads the page again.** (Chosen.) Each load
   has one fixed layout, so the shell works as it does for every other text. Changing days blinks
   and starts the camera over.
2. **One page that swaps its layout in place.** The shell would gain a way for a text to replace its
   squares and labels while running: the camera, hit testing, the search index, the cross-fade and
   links would all have to follow. It is smooth, but it changes shared code for this text alone,
   and the cross-fade between days would mean nothing (see Anti-goals).
3. **A page per day** (`/liturgy/weekday/`, ...). Five page entries, five copies of the setup, and
   search and links split five ways, for nothing that 1 lacks.

Danyel chose 1, to start with. If changing days feels clunky, 2 can come later with little change
inside `apps/liturgy/`.

## Design

### The page

`apps/liturgy/`, laid out like `apps/ieeevis/` and `apps/euaiact/`: `main.ts`, `text.ts`,
`layout.ts`, `data.ts`, `files.ts`, `page.ts`, `site.ts`, `search.ts`, `baseColor.ts`,
`overlays/`. A `LITURGY` entry in `packages/site/src/pages.ts` with `path: '/liturgy/'`,
`dataDir: 'liturgy'`, `live: true` and the host `liturgy.torahmap.org`, a custom-domain route in
`wrangler.jsonc` as the Talmud's has. `wrangler.jsonc` also gains `/liturgy` and `/liturgy/*` in
`run_worker_first`, which `test/wrangler.test.ts` requires of every page.

### The day in the link

The link names the day as `?day=weekday`, `shabbat`, `yom-tov`, `rosh-hashanah` or `yom-kippur`.
With no day, or an unknown one, the page opens the weekday.

The shell writes the address from the keys it knows (`writeLink` in `packages/link/src/link.ts`),
so it drops any other key on the first pan or zoom. IEEE VIS's `?fill=` experiment was lost this
way. So `LinkKeys` gains `fixed`, key and value pairs the text writes into every link it makes
(`{ day: 'yom-kippur' }`). `writeLink` writes them before its early return for a story stop, and
`takenKeys` reserves them against overlay keys. The value comes from `liturgyText(day)`, so the
shell never reads it back. It says nothing about days. I chose this over putting the day in the path
(`/liturgy/yom-kippur/`), which would also need the Worker and the dev server to serve the same
page at five paths.

`main.ts` reads the day before `createApp` and builds the text for it: `createApp(liturgyText(day))`.
Everything that depends on the day (`files.first`, the layout, labels, the map's title) comes from
that one value.

### Changing days

The map's title, above the first service at the right, names the day and opens a list of the five
days. Picking one goes to that day's link and keeps the search and the overlay, which mean the same thing on
every day. It drops the pinned square, the pan and the zoom, which don't. The picker builds that
link from the address as it stands (`window.location.search`, with `day` swapped and the square,
pan and zoom keys removed), which the shell keeps current; the shell gains no way to read its state.

The map's labels take no pointer events (`#map-labels` in `frame.css`), so the title is a button
that takes them itself and can be reached from the keyboard. The About panel's Controls table has no row for a text's own controls, so the title's button is not
listed there.

### Data

`scripts/liturgy/build.py` replaces `experiments/liturgy/render.py`. It keeps the reading, the row
rules and the source match, drops the SVG drawing, and writes for each day, to
`public/data/liturgy/<day>/`:

- `structure.json`: the services, their sections and prayers, each prayer's squares in order with
  a flag where a row starts, and each square's overlay values: how often the day says it and its
  sentence's number in `said.json`, beside the days' folders (both left out for a sentence under
  three words), and the verses it quotes with the words that quote each. The Torah reading
  placeholder is marked as such.
- `texts.json`: each square's Hebrew sentence, and each piece's Sefaria reference.

It reads the Koren files from `~/data/torahmap/liturgy/raw/`, which `scripts/liturgy/download.sh`
fetches from Sefaria's export bucket (`json/Liturgy/...`; `scripts/download-texts.sh` names the
Tanakh's editions and stays as it is), and the Tanakh from `public/data/all-texts.json`. The data
files go in git, as the AI Act's do; CI does not run the script, and the tests check the files as
committed. Running the script twice gives identical files.

Square ids are `<service>.<n>`, n counting the service's squares from 0 (`shacharit.212`), so a link
to a square survives a change in another service. The services' slugs come from the sketch's
service names: `friday-night`, `maariv`, `kol-nidrei`, `shacharit`, `musaf`, `minha`, `neila`,
`motzaei-shabbat`, `motzaei-yom-kippur`.

### Layout

`layout.ts` places what `structure.json` says, as the sketch does but read right to left, as the
Hebrew is (Danyel's choice after seeing it built). Each service is a band below the one before, as
the Talmud's map stacks its orders (Danyel's choice, to keep the day from running absurdly wide),
each band starting at the right and flowing down columns 12 squares wide and up to 48 rows tall, a
column breaking only between paragraphs, with a long section balanced over its columns. Rows fill
from the right. Each section and each named prayer in it starts with a blank row and the rows its
names wrap to (a prayer's name in plainer type than its section's, and left out when it repeats
the section's); a prayer with no name starts with the blank row alone. A piyut whose stanzas are each one sentence, with a refrain between them (Eleh
Ezkerah), runs a row per turn of the poem: its stanzas, two blank squares, then
the refrain, so the refrains stand in a column of their own. The refrains are a hand-picked list in
the script (Danyel's choice: few services are ever added), from what `refrains.py` finds. A piyut
whose stanzas each open with the same words (אמרו לאלהים) sets those words apart the other way:
the opening words, two blank squares, then the stanza; those openers are a hand list beside the
refrains. Rows start where the data says; the rules for where are in the script alone. The Torah reading placeholder's squares are items
like any other, as IEEE VIS's pieces of a paper with no text are: they count in the ids, are drawn
dark with a ring, and their popup says "Torah reading". Search does not index them.

### Labels

A service's name stands sideways to the right of its band, reading down, at twice the size, as
the Talmud's map names an order (Danyel's choice). The other names are Hebrew then English,
right-aligned within their column, in rows the layout keeps for them; a name too long for one line
puts its English on a line of its own, so neither language breaks unless it alone is too long
(Danyel asked for smarter wrapping than "Reading of" beside the Hebrew and "the Torah" below).
They are Koren's section names (Pesukei DeZimra, the Amida, Selihot), and the prayers' names inside
them (the Amida's blessings, Divine Might among them), in plainer type; a service of a single
section has its prayers' names as section names. Section names in Hebrew come from Sefaria's schema; prayer names from Koren's Hebrew headers, and from a table in the script for the closing prayers
Koren prints none over (`2026-12-22-liturgy-closing-names.md`); services' from a table in the
script. The layout estimates how many lines a name wraps to from its letters. `mapNames.ts` draws
them: the kit's tabs grow upward from a book's first row, where these need room kept above a
section's first row.

### Popup

The section and prayer as the reference and the square's Hebrew sentence, with a link to its piece
on Sefaria. Hebrew is the only language.
With the Sources overlay on, the popup also names the verses quoted and marks the words that quote
each as search marks a term, in the color of the verse's part (Danyel's choice over the Echoes
overlay's yellow), leaving a lead-in such as כַּכָּתוּב בְּתוֹרָתֶֽךָ unmarked. The overlay colors
a square by its first verse.

### Overlays

- **Repeats.** How many times the day says the sentence: once, twice, three times, four, five or
  more. A sentence of fewer than three words (אמן, קדוש) is too short to count and keeps its plain
  color (Danyel's choice). The sketch's `repeats` picture.
- **Sources.** The part of the Tanakh its first verse is in: Torah, Prophets, Psalms, the other
  Writings; unquoted squares keep their plain color. The sketch's `sources` picture.
- **Days.** Which of the five days the sentence is said on, with links to its places on the others:
  see [its own design](2026-12-22-liturgy-days-places-design.md). A sentence of fewer than three
  words keeps its plain color, as in Repeats.

Each is a fixed set of colors with a swatch legend, like IEEE VIS's Sections overlay. The colors
from the sketch are a starting point.

### Search

A term search over the Hebrew, built with `createTermSearch` as the AI Act's is, using the Hebrew
search language from `packages/hebrew` (`hebrew()`).

### Stories and Go to

No Go to (IEEE VIS's Go to is already empty). Each day has one one-stop story showing the whole
day, because the shell opens on a story and needs one. The About panel says what the map is and
credits Koren and Sefaria.

### Tests

- The link keeps the text's own keys through `writeLink` and `readLink`, story stops included.
- The layout: a column breaks only between paragraphs; a section longer than a column is balanced
  over its columns without a column passing 48 rows; a row starts where the data says; a paragraph
  longer than 48 rows stays whole; refrains and openers are set apart; a service's name stands
  beside its band.
- The quotes: a short quote inside a long sentence is found, a sentence keeps each verse it quotes,
  and of parallel verses only one.
- The shipped data is valid: square ids are unique within a day, every square has its Hebrew, every
  quoted verse exists in the Tanakh.
- The day picker keeps the search and overlay and drops the square.
- The script's numbers per day (squares, words, how much is quoted) are a report printed beside it,
  not a test.
