# Reading what a commentator does with the verses he cites (#692)

Status: proposed, 2026-12-04. Replaces the design built in #703, which Danyel closed.

## Why the first attempt failed

#703 drew a line from each verse a commentator cites to the verse he was writing about, and back.
Danyel's verdict on the built version:

1. Too many lines go into and out of a verse (Ibn Ezra's comment on Exodus 2:2 cites 34 verses).
2. You can't tell which lines go in and which go out.
3. It doesn't tell the story of how Ibn Ezra uses a verse, such as Exodus 2:2. It's just a lot of
   stuff.

He asked that the next attempt start from point 3.

## What the story is

The story is in Ibn Ezra's own words. His comment on Exodus 2:2 ("The woman conceived and bore a
son; and when she saw how beautiful he was, she hid him for three months") has three parts, and
Sefaria's links export already says which part cites which verse:

| part | the words he explains | what he argues | verses he cites |
|---|---|---|---:|
| 1 | AND THE WOMAN CONCEIVED | Aaron and Miriam were older than Moses; he works the ages out generation by generation (Isaac was 60 when Jacob was born, Jacob 130 when he went down to Egypt…) | 25, nearly all in Genesis |
| 2 | AND THE WOMAN CONCEIVED | what "good" means for a person: the soul, the eye, or the body | 3 |
| 3 | THREE MONTHS | Moses was not born premature; the order the tribes are listed in is not the order they were born (Genesis 30), and Hannah "at the turn of the seasons" (I Samuel 1:20) | 6 |

Seen this way, 34 lines become three arguments, each with a handful of verses. That holds across
the five commentators: grouped by part, 95% of parts cite five verses or fewer (median 1, 99th
percentile 13, most 74), measured on the links export the map is built from.

What the map lacks is the words. The links export has only references; the app has never fetched
anything from Sefaria while running, and builds no commentary text into its data. Sefaria's API
returns a comment's parts in order, in Hebrew and, for all five commentators, at least partly in
English (Strickman for Ibn Ezra on the Torah, Chavel for Ramban, community translations for Radak
and Abarbanel), and it answers requests from other sites (`access-control-allow-origin: *`).

## Approaches

**A. The comment's own words in the panel (recommended).** Pinning a verse the commentator comments
on opens his comment in the overlay panel, part by part: the words he explains as a heading, the
text, and under it the verses that part cites. One part is open at a time; its verses are ringed
on the map. Hovering one of them, in the panel or on the map, grows a single line from the
commented verse to it. It answers point 3 directly, and points 1 and 2 follow: there are only a
few rings at a time, at most one line, and every line goes out from the comment being read.

**B. The words he explains, without the text.** The same panel, but each part shows only its
heading and its verses. Cheaper: the headings could be built into the map's data from the Sefaria
dump already on disk. But the heading says what he explains, not what he argues, and two parts
can share one (parts 1 and 2 above are both "AND THE WOMAN CONCEIVED"). It shows the structure
without the story.

**C. The map alone.** Pinning a commented verse colors each part's verses in its own shade and
dims the rest; no text. It shows where he reached, Genesis's genealogies for the ages, but not
why, which is the point Danyel asked to start from.

![Mockup of A: Ibn Ezra on Exodus 2:2 in the panel, the third part open, its six verses ringed on the map, one line to I Samuel 1:20](images/2026-12-04-reading-a-commentators-citations/mockup-ibn-ezra-exodus-2-2.png)

*Mockup of A over today's Ibn Ezra layer (square positions approximate). Exodus 2:2 is pinned; the
"Three months" part is open, so Genesis 25:26, 30:13–23 and I Samuel 1:20 are ringed; the pointer
is on I Samuel 1:20, so one line grows to it. The text is Strickman's translation, cut short.*

## The design (A)

### Reading a comment

- **When.** A commentator is chosen in References and a verse he comments on is pinned. Hovering
  does not open it: the text arrives from Sefaria and is long, so it waits for a click.
- **Panel.** Under the legend: "Ibn Ezra on Exodus 2:2", a "Read on Sefaria" link, and one block
  per part. A block shows the words he explains, the number of verses it cites, the text, and the
  cited verses as small buttons. Closed blocks show two lines of text; the open block shows all of
  it, and the panel scrolls. A part that cites nothing is still shown, with no buttons, so the
  comment reads whole.
- **Which part is open.** The first part that cites a verse, unless the reader came from a cited
  verse (below), then the part that cites it. Clicking a block opens it; hovering does not, since
  each change of part changes the picture and goes through the renderer's cross-fade.
- **The map.** The open part's cited verses get a ring, through the picture's `rings`, which the
  engine already draws. Nothing else changes: the layer stays as it
  is, dimmed a little if the rings don't stand out on it (builder's call, checked by eye).
- **One line.** Hovering a verse button, or a ringed square, grows one line from the commented verse
  to it, through the pointers Echoes uses. No pointer shows at rest: #703 added a pointer of length
  0 that shows only while grown (`pointers.ts` on branch `issue-692-lines`), which this reuses.
  Clicking a button travels to that verse and pins it. If he comments on that verse too, the panel
  shows that comment; if not, it shows where he cites it (below), which includes the comment the
  reader came from, so the way back is one click.
- **The commentary's other works.** Ibn Ezra's short commentary on the Torah ("Ibn Ezra HaKatzar")
  is a separate text; it gets its own heading after the long one, under the one Ibn Ezra choice.
  The data stores each comment's work title as the export gives it ("Ibn Ezra HaKatzar on
  Exodus"), so the API request needs no table of titles.

### Coming from a cited verse

- **Hover.** The popup line names where he cites it: "Ibn Ezra: cites on Exodus 2:2", or past two
  places "cites on Exodus 2:2 and 3 other verses". No lines.
- **Pin.** The panel lists those places, one row each, with the words he explains there ("Exodus
  2:2 · Three months"). Clicking a row travels to that verse, pins it, and opens the comment at the
  part that cites the verse you came from, its button highlighted. The reader always reads from
  the comment outward, so a line never runs the other way.

### Data

- **Which part cites which verse.** `process_sefaria_links.py` already reads each citation's
  comment reference ("Ibn Ezra on Exodus 2:2:3") and throws it away. It keeps it, for the five
  commentators only, in a file loaded when a commentator is chosen: for each verse he comments on, its
  parts, and for each part the verses it cites. Who cites a verse from where is the same data read
  from the other end, inverted when the file loads. About 43,000 citations; the builder measures
  the size, and splits the file per book if one commentator's file is over about 300 KB
  compressed (Claude's call). Branch `issue-692-lines` holds #703's version of this script change, which kept the
  same references inside `counts.json`; the builder can start from it.
- **The text.** Fetched from Sefaria's API when a verse is pinned, one request for the whole comment
  ("Ibn Ezra on Exodus 2:2"), English where Sefaria has a translation and Hebrew otherwise.
  Footnotes are dropped. If the request fails, or the API returns a different number of parts from
  the one the export implies, the panel shows the parts numbered, each with its verse buttons, and
  the "Read on Sefaria" link: the verses stay reachable without text that might sit under the
  wrong part. The site sends no content-security policy, and Sefaria answers other sites, so no
  deploy change is needed; the browser's own cache is enough.
- **Quoting Commentary as a whole** stays as it is, as Danyel chose for #703: too many works, many
  not commentaries on verses of the map.

### Left to the builder

- The words he explains: the English translations open each part with them in capitals ("THREE
  MONTHS."), the Hebrew in bold. Where neither is there, the block has no heading.
- A comment on a range of verses sits on its first verse, as in #703; one on an introduction has no
  verse on the map and is not shown.
- A citation of a whole chapter ("I Samuel 20", which the export lists for part 3 above) is not a
  verse on the map; the script already drops those.
- How often the export's part numbers match the parts the API returns. Checked on Exodus 2:2; the
  builder checks a sample from each commentator and reports how often the fallback above would
  show.
- How the panel looks on a phone, where it is a sheet below the map.

## Questions for Danyel

1. Approach A, the comment's own words in the panel, over B (headings only) or C (map only)?
2. The text fetched live from Sefaria when a verse is pinned, the map's first live request to
   another site; or built into the map's data from the Sefaria dump, which keeps the map
   self-contained but adds a text extraction and a few megabytes, loaded per book?
3. English where Sefaria has a translation, else Hebrew; or Hebrew always; or both?
4. On the map: rings on the open part's verses and one line to the verse under the pointer; or a
   line to every verse in the open part; or rings only, no lines?
