# Which verses the liturgy quotes: the liturgy map against References

Status: proposed (#816).

## The problem

The liturgy map's verse links open the Tanakh map with References on Liturgy. For 194 of the 1,251
verses the map names, that page then says "no references in the liturgy".

## What is wrong

**Mostly References.** The 194, checked by reading each verse against the sentence that quotes it:

| | Verses |
|---|---|
| The liturgy says the verse; the map is right | 185 |
| A stock phrase that happens to match four words; the map is wrong | 7 |
| The right words, credited to the wrong verse | 2 |

Sefaria is not missing most of these links. References throws them away. When a prayer book prints a
whole psalm, Sefaria links it once, as "Psalms 27" or "Psalms 27:1-14". `parse_verse_refs()` drops a
range of more than ten verses, and cannot read a chapter with no verses at all. That limit is there
for commentary, where a long range names a weekly portion rather than remarking on its verses. In a
prayer book a long range is a passage printed there to be said. So Psalm 27, said daily for weeks
each autumn, counts zero for most of its verses.

**The map's nine mistakes:**

- Stock phrases: Leviticus 1:4, Jeremiah 3:22, 14:22 and 19:15, Proverbs 20:8, Daniel 9:14, Ezra 3:2.
  For example, "אתה הוא יהוה אלהינו" is credited to Jeremiah 14:22.
- Wrong verse: "וידבר יהוה אל משה לאמר" is always credited to Exodus 6:10, its first appearance, when
  the prayer goes on with another passage (Exodus 30:17, Numbers 28:1). "הודו ליהוה כי טוב" is always
  Psalms 106:1, even where Psalm 118 or 136 is being said.

**The other direction.** References counts 2,685 verses the map does not name. 1,967 of them are
linked only from other books: Sefard and Edot HaMizrach prayer books, Selichot, the Haggadah. Where
the map's sentences could be matched to Sefaria's Ashkenaz texts (77% of them), only 93 of the
2,685 share three words in a row with the sentence Sefaria links, and 37 share four. Those 37 are mostly the
same words found in two verses, where the map names the other one. So the map misses little.

## The change

1. **Count the passages a prayer book prints.** For links from the Liturgy shelf only, count a range
   of up to 40 verses, and a whole psalm. Other shelves keep the limit of ten. The 194 become 56.

   ![Psalm 27 now and with the change](2026-12-22-liturgy-references/psalm27.png)

2. **Say whose count it is.** The popup says "no references in Sefaria’s liturgy links", and the
   same with a number. This covers the 56 that remain, Leviticus 8:34 among them.

   ![Leviticus 8:34 with the new wording](2026-12-22-liturgy-references/leviticus.png)

The map's nine mistakes get their own issue: they need a rule for choosing between verses, and #799
may replace the matching altogether.

### What it does to the Liturgy picture

| | Now | With the change |
|---|---|---|
| Verses with a Liturgy count | 3,742 | 5,071 |
| Highest count | 181 | 182 |
| Named by the map, not counted | 194 | 56 |

Of the 1,329 verses added, 138 are ones the map names. Of the other 1,191, 750 are in Torah readings
and scrolls printed in the prayer books, and 346 are psalms. The last 95 include passages a prayer
refers to without printing them, such as Korah's rebellion (Numbers 16:2-35). The 554 links also
join "All linked texts".

The limit of 40 is not delicate: anything from 21 to 60 leaves 56 or 57. Above 80, weekly portions come
in (7,533 verses at 200). Whole chapters outside Psalms stay out, because they are often passing
allusions: a line of Psalm 97 in the Ashkenaz prayer book is linked to all of Exodus 10.

`python3 -I scripts/liturgy/compare_references.py` prints these figures.

## Approaches

- **A. Fix the count and the wording (proposed).** One rule in the generator, one string.
- **B. The wording alone.** The smallest change, and true, but Psalm 27 still shows as unsaid.
- **C. Add the map's quotations to the count.** All 194 go, but the number then mixes two sources,
  counts a quotation twice when both found it, and takes in the nine mistakes. The place for one merged
  list is #799.
- **D. Open the plain map for verses with no count.** Hides the disagreement from readers coming by
  link; the Liturgy picture stays wrong for everyone else.

## How it is built

- `parse_verse_refs()` takes the longest range to accept, and `process_file()` passes the liturgy's
  limit once it knows the far text's shelf. A whole psalm is read for that shelf only. The
  commentators' code is untouched.
- `WHERE.Liturgy` in `apps/tanakh/src/overlays/references.ts` holds the wording.
- `counts.json` is regenerated from the links export already on disk, so nothing but the Liturgy
  counts and the totals they are part of should change; the diff is checked for that.
- `compare_references.py` then reads the rule from the generator instead of trying limits.

## Testing

- Unit: a liturgy link to a whole psalm, and to 40 verses, counts for each verse; 41 verses, and a
  whole chapter outside Psalms, count for none; a commentary link of 11 verses still counts for none.
- By hand: Psalms 27:3 and Leviticus 8:34 from the liturgy map's links, on a desktop and a phone.
