# Longer same-root lists: where the roots come from

**Issue:** #718
**Date:** 2026-12-04
**Status:** Proposed; waiting on Danyel. Measured, nothing built.

## The question

The "Same root" list under a search term (#712, design in `2026-12-01-related-words.md`) takes its
families from BHSA, which records a root for only 1,357 of its 9,230 dictionary words. The lists
are short and leave out obvious relatives: שׁוב "return" lists only תְּשׁוּבָה, not מְשׁוּבָה
"apostasy" or שׁוּבָה "coming back"; שׁפט lists only שֶׁפֶט, not מִשְׁפָּט "justice". The issue
asks whether to fill the gaps, by a spelling rule or from BDB, and asks for measurements first.

Nothing a reader sees would change except how many words a list holds: same list, same "+ add".

## What I measured

`scripts/search/root-sources-report.py` builds the families three ways over BHSA's dictionary words
and compares them. The BDB data is the Open Scriptures lexical index
(github.com/openscriptures/HebrewLexicon), downloaded to `~/data/torahmap/tanakh/HebrewLexicon`.
Each of its entries names the entry it derives from (מִשְׁפָּט → שָׁפַט), so a BDB family is
everything that leads back to one root.

**Matching BDB to BHSA.** The two dictionaries number words their own way. I matched them without
Strong's numbers: same letters and part of speech; where that leaves several BDB entries in
different families, the one with the same vowels; then the one whose gloss shares a word. That
matches 8,031 of 9,230 dictionary words, covering 91% of the words in the text. 785 have no BDB
entry with those letters (mostly names and Aramaic spellings), and 414 stay ambiguous and are left
out.

**How long the lists get.** For each dictionary word, how many other words its list would hold:

| other words | BHSA (today) | spelling rule | BDB |
|---|---|---|---|
| 1 | 1,308 | 1,130 | 1,206 |
| 2–3 | 982 | 1,400 | 1,667 |
| 4–9 | 535 | 1,007 | 1,308 |
| 10–19 | 0 | 48 | 90 |
| no list | 6,405 | 5,645 | 4,959 |
| longest list | 9 | 12 | 13 |
| share of the text's words that have a list | 35% | 38% | 51% |

So BDB gives about 1,450 more dictionary words a list, and a list for half of the words in the
text rather than a third. No list grows past 13, so the closed "Same root: N words" line still
works.

| verb | BHSA | spelling rule | BDB |
|---|---|---|---|
| בוא come | תְּבוּאָה | + מָבוֹא | + מָבוֹא, מוֹבָא, בִּאָה |
| שׁוב return | תְּשׁוּבָה | + מְשׁוּבָה, שׁוּבָה | + מְשׁוּבָה, שׁוּבָה, שׁוֹבָב, שׁוֹבֵב |
| ישׁב sit | (none) | (none) | מוֹשָׁב, תּוֹשָׁב |
| חטא miss | חֵטְא | + חַטָּאת, חֲטָאָה … | + חַטָּאת, חַטָּא, חֲטָאָה … |
| מלך be king | 6 words, incl. 3 names | + מַלְכוּת, מַלְכָּה, מַמְלָכוּת … (10) | 9: gains מַלְכוּת, מַלְכָּה, מְלוּכָה, Moloch …, loses Malcam, Milcom, Hammoleketh, which BDB files apart |

The table shows BDB is not simply more: where it disagrees with BHSA, BHSA's link goes.

**How many links are wrong.** I read random samples by hand (all in the report's output).

- *Spelling rule.* It adds 1,974 links. BDB disagrees with 398 of the 1,574 it can judge. Of 25 of
  those I read, about half are truly wrong, nearly all the same way: the noun comes from a
  different root with the same letters. קֶרַח "frost" joins קָרְחָה "baldness", עָנִי "humble"
  joins מַעֲנָה "ploughing line", מַזְמֵרָה "pruning-knife" joins זִמְרָה "melody", עוֹג Og joins
  מָעוֹג "venue". That puts roughly one link in eight wrong, too many to show a reader unchecked,
  which is why the earlier plan rejected it. The rule cannot see which of two same-letter roots a
  noun belongs to, so it cannot be tuned out of this.
- *BDB.* It adds 4,947 links. Of 40 I read, 2 are wrong because my matching took the wrong
  homograph: the two verbs spelled רעשׁ ("quake", "be abundant") end up together, and so do שׁבר
  "buy grain" and שֶׁבֶר "breaking". About 5%, and all of that kind. The rest are BDB's own
  judgement; a few will surprise a reader (Job with אֵיבָה "enmity", Isaac with צְחֹק "laughter",
  Gilgal with "wheel") but they are what the standard dictionary says.
- *BHSA against BDB.* Of BHSA's 2,522 links where BDB matched both words, BDB agrees with 1,829.
  Most of the rest join a common noun to a name spelled the same (גַּד "fortune" and Gad, שָׂרִיד
  "survivor" and Sarid), which BHSA's rule does and BDB doesn't; some are my matching again.

## Approaches

**1. Spelling rule.** No new source, a few lines in the generator. Lists grow less than with BDB
(38% of the text against 51%) and about one added link in eight is wrong. Not recommended.

**2. BDB, matched by spelling, vowels and gloss (recommended).** What I measured. One new source
file read by the generator, about 5% wrong links, all from homographs. Words BDB cannot be matched
to (about 1,200, mostly rare names) keep the family BHSA gives them.

**3. BDB, matched through Strong's numbers.** The issue's suggestion. BDB's index carries Strong's
numbers, and the Open Scriptures Hebrew Bible tags every word in the text with one; aligning its
words to BHSA's verse by verse would match each BHSA word through what it is in its verses rather
than its spelling, which settles the homograph cases. It costs a second download and an alignment
step that has to cope with the two texts dividing words differently. Worth it only if the 5% shows
in use; it changes no other part of 2.

## The design (approach 2, unless Danyel picks otherwise)

- **Data.** The generator reads the BDB index beside BHSA, matches each dictionary word as above,
  and writes as its root the BDB family's root where it has one, otherwise BHSA's root as today.
  The column in `lexicon.json` stays; only its values change. As now, a root is written only where
  another word of the same language shares it, so the file grows by about the 1,450 new rows'
  roots.
- **The source file.** `LexicalIndex.xml` (1.8 MB) is read from `~/data/torahmap/tanakh/` like BHSA
  is read from `~/text-fabric-data`, and `DATA_REGENERATION.md` says where to get it. Not checked
  into the repo.
- **Names.** Kept in the families, as BHSA's already are (Edom with Edomite, Adam with אָדָם). BDB
  adds 373 links that touch a name; most read fine, a few are BDB's guesses at a name's meaning.
- **Where BDB and BHSA disagree, BDB wins.** About 700 of BHSA's links go, mostly a noun joined to
  a name of the same spelling. Keeping both would let one BHSA link join two whole BDB families.
- **Hebrew and Aramaic** stay apart, as BDB keeps them.
- **The UI** does not change. The plan doc's "Gaps in the families" note goes.
- **Tests.** The generator's unit tests get a small fake index: a derived noun joins its verb's
  family; two homographs with different BDB roots stay apart; a word with no BDB entry keeps BHSA's
  root. The report stays beside the generator as a measurement, not a test.

## Left to the builder

- Joining the two sources for words BDB cannot match: where such a word's BHSA family holds a
  matched word, it joins that word's BDB family.
- Whether to hand-list the few homograph mismatches found while building, in the generator, as a
  short table of corrections.
