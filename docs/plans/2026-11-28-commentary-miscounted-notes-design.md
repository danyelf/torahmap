# One work's many notes on a verse (#196)

Status: design, waiting on Danyel's approval. 2026-11-28. Replaces the same day's "count each work
once" design, which was built and then set aside.

## The problem

The Commentary overlay adds up every link Sefaria records to a verse. Two works file hundreds of
links under one verse: the Kehot Chumash has 952 on Numbers 33:1, and Midrash Sekhel Tov 390 on
Exodus 16:29. In Commentary, Numbers 33:1 had 1,015 links and the next verse about half that, so
one verse set the top of the color scale.

## The two pile-ups are different things

**The Kehot Chumash on Numbers 33:1 is an error in Sefaria's export.** The export lists links to
notes 1 through 952 of the Kehot Chumash on that verse. Sefaria's site holds one note there (the
Ba'al Shem Tov on the 42 journeys). Nothing else in that work looks like it: it links to 963 Torah
verses, half of them with a single note, and its next largest verse has 8. The export of
1 November 2026 still carries all 952.

**Midrash Sekhel Tov on Exodus 16:29 is real.** The site shows hundreds of notes there, a long
treatment of the Sabbath laws. Its counts fall away gradually (390, then 216 on Exodus 12:20, 129
on Exodus 16:10), and half of its 1,800 verses have three notes or more.

## The design

Guideline: count every link, as main does, and correct the one known error by hand.

- `process_sefaria_links.py` gets a short list of corrections beside its other judgment calls.
  Each entry names a work and a verse and gives how many notes really exist there, with a comment
  saying what was checked on Sefaria. Today it has one entry: the Kehot Chumash on Numbers 33:1,
  one note.
- The run prints each correction it applied, and warns when an entry no longer matches more links
  than it allows, so the entry is deleted once Sefaria repairs its export.
- The counts are regenerated from the 1 November export, and the overlay's credit says November.
- Everything else stays as on main: the hover says "N references", the legend axis shows the same
  counts, and the data file holds one number per category.

Measured on the November export, the highest counts with the correction applied:

| Category         | As exported                           | Corrected                            |
| ---------------- | ------------------------------------- | ------------------------------------ |
| Commentary       | Numbers 33:1 = 1,015, then 518        | Genesis 1:1 = 518, Exodus 3:15 = 382 |
| Midrash          | Exodus 16:29 = 422, then 228          | unchanged                            |
| All linked texts | Genesis 1:1 = 1,735, Num 33:1 = 1,120 | Genesis 1:1 = 1,735, then 1,035      |

Numbers 33:1 falls to 64 in Commentary. Talmud, Liturgy and every other category are untouched,
so the stories need no second look.

## Why no formula

The color scale is already logarithmic, from 1 to the category's highest count, and that absorbs
what is left. In Midrash, Sekhel Tov's two verses stay on top at 422 and 228 with the next at 179;
a verse with 100 references sits 76% of the way up the scale, and would sit at 89% if 179 were
the top. An earlier sweep found that capping each work at 10 links per verse left the ranking of
verses almost unchanged (correlation 0.9998), so the pile-ups only ever mattered at the very top
of the scale.

Rules that were measured and set aside (September export):

- **Each work once per verse** (built first). It reduces the Talmud's many citations of a verse
  to one per tractate: Deuteronomy 24:1 falls from 133 to under 35, and Exodus 22:8 from 10th to
  151st for Talmud.
- **A comment counts once per work, a citation once per place.** Sefaria marks which links are
  comments on the verse, so the rule can be built. It hides how much Sekhel Tov says about the
  Sabbath (Exodus 16:29 falls to 20).
- **The square root of each work's comments, plus its citations.** Keeps Sekhel Tov visible
  (about 20 of the verse's 42), but it dampens the counts a second time before the log scale does,
  the color and the hover need separate numbers in the data file, and the legend axis stops
  matching the hover. It still gave the Kehot error the weight of 31 commentators.

The square root can be added later if a commentator's twenty notes counting as twenty comes to
matter in the hover.

## Open

The November export adds a work that makes a new high count: Mechokekei Yehudah's Yahel Ohr, a
commentary on Ibn Ezra, has 285 notes linked to Exodus 3:15, where Ibn Ezra has a long excursus
on the divine name. That looks like the Sekhel Tov kind, a real long treatment, and is left
counted. It has not been checked against the text on Sefaria.

## How it fits with #116

#116 (one commentator at a time) adds per-commentator counts to the same file and also counts
every note, so the two now count the same way. This lands first, and #116 regenerates on top.
