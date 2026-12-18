# Search data

Four of these files are the Hebrew dictionary behind meanings-mode search — the mode
where typing מלך finds every inflected form of the word, not just that spelling.
The fifth, `english-alignment.json`, pairs the Hebrew words with the English; it is described in
[DATA_REGENERATION.md](../../../DATA_REGENERATION.md#english-alignment), and the rest of this page
is about the four. All are generated. Do not hand-edit them.

## Where they come from

The source is the **ETCBC BHSA database** (Biblia Hebraica Stuttgartensia
Amstelodamensis), version 2021, read through the Text-Fabric toolchain.

BHSA identifies every word in the Hebrew Bible with a lexeme — a dictionary
entry — and keeps homographs apart, so the preposition "upon" and the verb
"ascend" are separate entries even though they are spelled alike. It also
carries an English gloss for each lexeme and the grammatical parsing of every
occurrence. Nothing else we looked at has all three.

## What each file holds

| File | Contents |
| --- | --- |
| `lexicon.json` | The dictionary. One row per lexeme: vocalized display form, English gloss, part of speech, language, the spelling it is most often printed with, and its root where another word of its language shares it (see below). |
| `word-lexemes.json` | Written form → the lexemes it could be, most frequent reading first. Keys have their points stripped and their final letters folded to the medial shape, matching what the search box does to what you type. Includes the spellings Sefaria prints where BHSA spells a word differently, each filed under the word BHSA parsed at that place in the verse. |
| `verse-lexemes.json` | Verse id (`Genesis.1.1`, as `verseId` in `@torahmap/link` writes it) → the distinct dictionary words the verse uses, one per printed word. This is what search actually queries. |
| `verse-morphology.json` | Every word of every verse in text order with its lexeme and its grammatical parsing, and where each printed word begins and ends. This is what names the word a reader clicks or a search marks, rather than guessing from its spelling. 4.5 MB, more than the other three together, so it is fetched when the first verse is displayed rather than at startup. See below — its morphemes are not the words you see on the page. |

Lexemes are referred to throughout by their position in the `lexicon.json`
array rather than by name, which is what keeps the two per-verse files small.

## Morphemes are not words

ETCBC counts in morphemes, not in printed words. The בְּ of בְּרֵאשִׁית, the הַ of
הַשָּׁמַיִם and the וְ of וְאֵת are each a morpheme of their own, so the seven words of
Genesis 1:1 are eleven morphemes. Over the whole Tanakh there are 426,590 of
them against 305,509 printed words. Reading the file as a list of words, which
its old description invited, silently shifts every word after the first prefix.

So each verse in `verse-morphology.json` is three arrays rather than one:

```json
"Genesis.1.1": [ [[0,0],[1,1],[2,2], ...],   // morphemes, in text order
                 [2,1,1,1,2,2,2],          // morphemes per printed word
                 [] ]                      // words a maqaf follows
```

`words` sums to the length of `morphemes`. A **0** means the printed word is a
further part of the dictionary word before it: תּוּבַל קַיִן is one entry in the
dictionary and two words on the page, so the second gets no morphemes of its
own.

A printed word ends at a space **or at a maqaf**, the hyphen in כָּל־הָאָרֶץ. That
keeps "all" and "the earth" apart, which is the point — they are two dictionary
words. `joined` lists the positions a maqaf rather than a space follows, so
anything that wants the whole printed word back can rejoin them.

### Verses the page divides differently

In a few dozen verses the Hebrew in `all-texts.json` divides into words
differently from BHSA; the generator prints how many. Almost all are
compound proper names: BHSA writes צוּרִי־שַׁדָּי with a maqaf where Sefaria
writes צוּרִישַׁדָּי solid. In II Samuel 7:22 the two print
different words (אֲדֹנָי יְהוִה against יְהֹוָה אֱלֹהִים), and Joshua 21:36 and
21:37 have no Hebrew in Sefaria at all.

A position in `words` is one word out in those verses, so the generator lines
their words up by letter instead, and `realigned` lists, for each such verse,
the lexemes of every word the page shows. A word the page shows as one and
BHSA as two is both; a word BHSA prints as one and the page as two gets the
morpheme it covers, so the page's הללו יה is "praise" and "Yah".

### Splitting the displayed text the same way

To line up against the Hebrew in `all-texts.json`, fold it the way
`displayed_words()` in the generator does, or the counts will not match:

- drop the scribal paragraph marks `{ס}` and `{פ}` — there are 3,552, and each
  one shifts everything after it;
- drop the ketiv, which Sefaria prints in round brackets beside the qere in
  square ones; BHSA carries only the word that is read;
- split on whitespace and maqaf, and keep only Hebrew letters.

`apps/tanakh/test/unit/search-lexeme-index.test.ts` asserts that every verse not in
`realigned` lines up under exactly those rules, so a change to either copy of
them fails the test suite with the offending verses named.

### Roots

Which words share a root comes from **BDB** (Brown–Driver–Briggs), as the Open
Scriptures lexical index gives it (github.com/openscriptures/HebrewLexicon,
CC BY 4.0): each entry names the entry it derives from, so a family is
everything that leads back to one root. BHSA records a root for only 1,357 of
its 9,230 dictionary words.

The two dictionaries number words their own way, so the generator matches them
up. The root column holds the BDB family's entry id for the words it matches,
and BHSA's root for the rest. About one link in twenty joins the wrong one of
two same-letter roots. The measurements behind this are in
`scripts/search/root-sources-report.py`.

### What counts as a word

Of those 426,590 morphemes, 121,790 are printed with nothing after them,
running straight into the next. Such a morpheme is part of a word rather than a
word, and is not indexed — it contributes no written form and puts no lexeme
into its verse. Every printed word is filed under the lexeme of its last
morpheme, its stem, so בְּרֵאשִׁית is found under רֵאשִׁית, not under the preposition.

That is why `verse-lexemes.json` says which dictionary words a verse *uses*
rather than which morphemes it contains, and why ו "and" and ה "the" match no
verse at all: they are never words. The prepositions that can carry a pronominal
suffix keep exactly those forms — לוֹ, עָלָיו, בּוֹ are words, and are indexed.

The rule needs one test because no bound morpheme in BHSA 2021 carries a
pronominal suffix. The generator asserts that and stops if a release breaks it.

## Regenerating them

One-time setup — Text-Fabric is a Python toolchain, so keep it out of your
system Python, and the BHSA download is about 270 MB:

```bash
python3 -m venv .venv
.venv/bin/pip install text-fabric
.venv/bin/text-fabric ETCBC/bhsa        # downloads into ~/text-fabric-data/
git clone https://github.com/openscriptures/HebrewLexicon ~/data/torahmap/tanakh/HebrewLexicon
```

Then:

```bash
.venv/bin/python scripts/search/generate-lexeme-index.py
```

The script rewrites all four files in this folder. It checks its own work: it
fails if the verse keys it produced disagree with `../tanakh-structure.json`.
BHSA and Sefaria number the verses identically except in Exodus 20,
Deuteronomy 5 and Numbers 25, and the script carries an explicit mapping for
those three chapters.

That check covers whether the verses line up, not how many words the index
names. For that, run `npm run report:click-resolution` afterwards and compare
against the baseline it keeps in `scripts/search/`.

## One thing to watch

`normalize()` in the generator and `normalizeHebrewForSearch()` in
`apps/tanakh/src/search/spelling.ts` must fold Hebrew the same way. If they drift apart, every
lookup misses and meanings search silently finds nothing. Change one
and you have to change the other.

The same goes for which characters separate one word from the next — maqaf,
paseq, sof pasuq and nun hafukha. The generator's `SEPARATORS` and `SEPARATOR_CODES` in
`packages/shell/src/hebrew.ts` have to hold the same four
codepoints, and the word boundaries above are only true while they do.

Each function folds both sources' quirks, including the one its own source
never produces — Sefaria's combining grapheme joiner, BHSA's one-character
shin. A rule that is inert on the data in front of you is the price of not
having to read the other function to predict this one.

`scripts/search/folding-cases.json` states the rules once; the test beside it
and `apps/tanakh/test/unit/search-normalization.test.ts` each assert their own side
against it. The check that would notice a rule missing from one side, or an
index built before one existed, is "resolves every word a reader can click" in
`search-lexeme-index.test.ts`, which walks the corpus through the real lookup.

`scripts/search/test_generate_lexeme_index.py` runs both implementations over
real verses and compares them word for word, which covers the separator sets
above as a side effect of covering everything else.
