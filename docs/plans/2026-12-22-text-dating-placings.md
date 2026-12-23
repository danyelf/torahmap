# Text Dating: place each book in the era its source names

Status: approved and built (issue #767): approach A. Dating the Torah by its sources (approach C) is an issue of its own.

## The problem

Some books sit in an era that contradicts their own note. Lamentations shows as Late Monarchic,
Ezra, Nehemiah and Chronicles as Hellenistic.

The placings in `data/text-dating-source.json` are mostly right; the build loses them. Every entry
names its `era`, but `scripts/generate-text-dating.ts` ignores it and keeps only `date_bce`, one
rounded year. The overlay then works the era out again from that year:

| Book | Era the entry names | Year | Era the map shows |
|---|---|---|---|
| Lamentations, Obadiah | Exilic | 586 | Late Monarchic (586 is in both, the earlier wins) |
| Chronicles | Persian | 325 | Hellenistic |
| Jonah, Psalms 90–150, Proverbs, Job, Song of Songs, Esther | Hellenistic | 350 | Persian |

That is 5,284 of the 23,206 verses. Ezra and Nehemiah are different: their entry itself says
Hellenistic, though the article lists their origins under Persian.

The popup's dates are wrong too. The build adds 25 years either side of the year, a margin no
source gives: Daniel reads "189-139 BCE" above a note saying "Between 168 and 164 BCE".

## Now and proposed

![Now](https://github.com/danyelf/torahmap/blob/3f33c59658ae7b4c91c26b7158fa16f7cb35e061/text-dating-now-map.png?raw=true)

![Proposed: Leviticus joins the rest of the Torah; in the Writings, Lamentations turns Exilic, Ezra to Chronicles Persian, and Job, Proverbs and the last third of Psalms Hellenistic](https://github.com/danyelf/torahmap/blob/3f33c59658ae7b4c91c26b7158fa16f7cb35e061/text-dating-proposed-map.png?raw=true)

Both are the real map; the second uses throwaway data, not committed.

## Approaches

- **A. Color by the era the entry names, and drop the year (recommended).** Fixes every row above
  at its cause, and there is less code: no years, no midpoints. The popup shows the era and the
  note, which already gives the date in words.
- **B. Change the years** (586 to 585, 350 to 320). The smallest change, but the years are then
  chosen to land in the right era, the popup prints them, and the next entry can go wrong the same
  way.
- **C. Date the Torah verse by verse, by its sources (P, J and so on).** The only way to break up
  the Torah's single color. It needs a second source, and the article says there is "no agreement
  over the non-Priestly source(s)". A separate issue if wanted.

## The design (A)

**Data.** `date_bce` goes. In `text-dating.json` a verse holds its era and note instead of a pair of
years. Where two entries cover a verse, the earlier era still wins; two entries in the same era for
one verse, or an unknown era name, stop the build.

**Placings.** The article's Table I files most books under a period. Changes to the entries:

- **Ezra, Nehemiah:** Hellenistic to Persian, where Table I lists their origins.
- **Leviticus:** Exilic to Persian. Table I lists it there with Genesis, Exodus and Numbers. On the
  map now it looks older than Genesis, which the article does not say.
- **Exodus 15:** only the Song itself, verses 1–18, is Pre-Monarchic. The prose in 19–27 joins the
  rest of Exodus.

**Kept as they are:**

- **Jeremiah:** Late Monarchic. Table I lists it under Exilic, but dates its start to the last
  decade of the 7th century.
- **Psalms 1–89:** Late Monarchic. Table II calls these psalms mostly pre-exilic; Table I's exilic
  entry is about when they were collected.
- **The rest of the Torah:** one color, apart from Deuteronomy, the poems and the Priestly
  Blessing. That is what the source says.
- **Deuteronomy 28:** Exilic, though the article gives it no date. Its note should stop citing the
  article.

**Popup.** Era, then note:

```
Now:       Hellenistic (189-139 BCE)
           Between 168 and 164 BCE, precisely dated thanks to …
Proposed:  Hellenistic
           Between 168 and 164 BCE, precisely dated thanks to …
```

**Tests.** The era a verse is colored and labelled by is the one in its data; the earlier era wins
an overlap; a bad era name or a same-era overlap fails the build. The tests of years, midpoints and
boundaries go. `data/text-dating-README.md` is updated to match.

For the history story (#768), this settles which era each passage belongs to.
