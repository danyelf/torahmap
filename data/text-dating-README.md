# Text Dating Data Format

## Source Format: `text-dating-source.json`

The source file is a flat JSON array. Each entry places one chapter, some
chapters, or (with `"all"`) a whole book in an era:

- **book**: Book name (must match names in `tanakh-structure.json`)
- **chapters**: `"15"`, a range like `"1-14"`, comma-separated ranges like
  `"1-14,16-40"`, or `"all"` for every chapter in the book
- **verses**: the same, within each of those chapters; `"6-end"` runs to the
  chapter's last verse
- **era**: the `id` of one of the `ERAS` in
  `apps/tanakh/src/overlays/text-dating/data.ts`
- **note**: explanation of the dating (source attribution, scholarly view)
- **citation**: optional URL, appended to the note as a link

Where two entries cover a verse, the earlier era wins: Exodus is Persian as a
whole, and the Song of the Sea in it Pre-Monarchic. Two entries in the same era
for one verse, or an era that is not in `ERAS`, stop the build.

### Example

```json
[
  {
    "book": "Exodus",
    "chapters": "15",
    "verses": "1-18",
    "era": "pre_monarchic",
    "note": "Song of the Sea - Late 13th century BCE, one of the earliest Hebrew poems.",
    "citation": "https://en.wikipedia.org/wiki/Dating_the_Bible"
  }
]
```

## Runtime Format: `public/data/text-dating.json`

`scripts/generate-text-dating.ts` writes one record per verse, by book, chapter
and verse: `e` is the era and `n` the index into `notes`.

```json
{
  "notes": ["Commonly dated to the Persian period."],
  "books": {
    "Ruth": [[{ "e": "persian", "n": 0 }]]
  }
}
```

## Regenerating

```bash
npm run generate:text-dating
```

See DATA_REGENERATION.md for when to record the date the article was read.
