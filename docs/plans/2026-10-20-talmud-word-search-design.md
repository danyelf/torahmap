# Searching the Talmud by dictionary word

**Status:** Plan. Danyel chose guidelines 1 to 11 by 2026-11-25. Each guideline records what was chosen and why; any of them changes when new evidence says it should. The full run (guideline 11b) stopped on 2026-11-28 at 604 of 4,090 batches; guideline 12 piloted two one-round versions with the English on 2026-11-28, and guideline 13 proposes settling the easy words before the model. Issue #382.

**Set aside on 2026-11-28**, because it had grown from a dictionary lookup into a research project. Where it stopped:

- Steps 1–3 of guideline 13 settle about 64% of words before any model call. The table of the 100 commonest forms was picked by hand, and Danyel judged that unsafe at the Talmud's scale.
- In Danyel's reading of the table's 25-row sample, #2, #5, #9 and #11 looked wrong. In each, the entry was right but the short gloss was not: it takes Jastrow's first English words, which are often his guess at the root ("[strength, endurance,]" for עוֹלָם) or only the first of several senses (שׁוּם II for מִשּׁוּם "because of").
- Two rule-based fixes to the gloss each fixed some entries and broke others (הוי, מַר IV, תני), so neither was kept. For Hebrew entries the gloss also prints the root as "same as".
- Proposed, not started:
  - glosses written once per entry by a model from the whole entry, checked by sample;
  - the table built from the full run's answers rather than by hand;
  - judging by random occurrences across the whole Talmud.

## What we want

In the Tanakh, typing a Hebrew word finds every form of it: typing אמר also
finds ויאמר and אמרו. It also lets the reader narrow the results by meaning.
That works because ETCBC's BHSA tags every word of the Bible with its
dictionary word.

Nobody has done that for the Babylonian Talmud. We want the same search
there. This document sets out what we can build from data that already exists,
as a series of numbered guidelines. Each one gives the choices, examples, and
what I recommend.

## Words used here

- **Spelling.** A word's letters, without vowels: אמר, ליה. The Talmud's
  search text has 92,015 different spellings of two letters or more. The text
  the map shows is the same words with Koren's vowels: אֲמַר, לֵיהּ.
- **Occurrence.** One place where a spelling appears. There are 1,849,397
  occurrences in all. (Single letters are left out, because search leaves them
  out.) Most of the percentages below count occurrences, because those are
  what a reader sees on the map.
- **Jastrow.** Marcus Jastrow's *Dictionary of the Targumim, the Talmud Bavli
  and Yerushalmi* (1903), the standard dictionary of Talmudic Hebrew and
  Aramaic.
- **Entry.** One headword in Jastrow, with its definition, such as אֲמַר "to
  say" (Aramaic). Jastrow often has several entries with the same letters.
- **Segment.** One of Sefaria's numbered passages within a page, usually a
  sentence or two ("Berakhot 2a:3").

The text measured is `public/data/talmud/search.json`, the William Davidson
edition with its abbreviations spelled out, which is what the Talmud's search
already reads.

## Where the data comes from

Sefaria publishes its whole database as a download (2.6 GB;
DATA_REGENERATION.md says how to get it). One part of it is a word list that
links spellings to entries in Jastrow: 130,058 links in all. Each link records
how Sefaria made it. There are four kinds, and they mean different things:

1. **Spellings found in the Talmud by a program** (65,286 links). These are
   spellings as they appear in the Talmud, prefixes included, such as דאמר and
   ליה. Each link also lists every segment where the spelling appears. They
   seem to have been made by a program that took prefix letters off and looked
   the rest up, so some links are wrong. For example, it links ליה ("to him")
   to the entry יָהּ ("Yah", a name of God), by reading it as ל + יה. It links
   מאי ("what?") to eight entries spelled אי, by reading it as מ + אי.
2. **The entry's own spelling** (about 55,000 links). Jastrow's headword
   itself, usually with vowels, and its plurals and verb forms. These list no
   passages.
3. **Jastrow's quotations** (9,866 links). The spelling where Jastrow's entry
   quotes a passage of the Talmud, with that passage named.
4. **Sefaria's hand-picked entries** (279 links). For a few hundred common
   Talmud words, someone at Sefaria chose the right entry: ליה → לְ־ ("to"),
   רבי → רַבִּי ("Rabbi"), מאי → מַאי ("what?"), דאמר → אֲמַר ("to say").

`scripts/talmud/word-forms-report.ts` measures everything below. The figures
are from the download of 2026-10-19.

## How far the list reaches

- **77.6% of occurrences** have a spelling that is in the list.
- Of those, **30.6%** link to a single entry. The rest link to several: 52.0%
  to two to five entries, 17.3% to more than five.

So for most words the list says "this could be any of these entries", not
"this is that entry". Here is what it says for three common words. The
definitions are the first words of Jastrow's entry.

**אמר** (44,000 occurrences), six entries, none hand-picked:

| entry | Jastrow's definition |
|---|---|
| אָמַר I (Hebrew) | to join, knot … to join words, compose (that is, to say) |
| אֲמַר (Aramaic) | the same: to say |
| אָמַר II (Hebrew) | to be thick, strong |
| אֵמֶר | a saying |
| אִמַּר | a lamb |
| מְרַר (Aramaic) | to be bitter; to grieve |

**רבי**, seven entries; Sefaria picked רַבִּי:

| entry | Jastrow's definition |
|---|---|
| רַבִּי | Rabbi, title of scholars ← Sefaria's pick |
| רבי (Hebrew) | to be many; to grow |
| רְבֵי (Aramaic) | to grow, become great |
| *רְבֵי | to shoot (a bow) |
| רְבֵי ² | to lie down, die |
| רִבֵּי | plural of "ten thousand" |
| רָבֵי | boy; apprentice |

**ליה**: יָהּ ("Yah"), יָהּ II ("Oh!") and, picked by Sefaria, לְ־ ("to").
The first two come only from the program that takes prefixes off.

## The guidelines

### Guideline 1. Build on Sefaria's word list at all?

- **1a. Yes.** It is the only existing data that links Talmud spellings to
  Jastrow.
- **1b. Build our own tagger.** Train a model, for example on Dicta's
  vowelled text (see #382), to pick the entry for each occurrence from its
  context. This is the only way to do much better than the figures below, but
  it is a research project, not a feature.
- **1c. Don't build a dictionary search for the Talmud.** Search keeps finding
  exact spellings, as it does now.

**Guideline: 1a.** The rest of this document assumes it.

### Guideline 2. Should our lookup take prefixes off?

This guideline and the next are about two different programs. This one is ours:
the lookup that will run when we build the file. The next is Sefaria's, which
made part of the list before we got it.

Hebrew and Aramaic attach short words to the front of the next word: ו "and",
ד "that/of", ב "in", ל "to", מ "from", ש "that", ה "the", כ "like". The
question is whether, when a spelling is not in the list, we take up to three of
these letters off and look up what is left.

- **2a. Only as written.** Reaches 77.6% of occurrences.
- **2b. Also with prefixes taken off.** Reaches 82.8%.

The extra 5.2 points are about half right. Of the 40 commonest spellings that
are found only this way, about 54% of their occurrences are right: משום as מ +
שום ("because of"), במקום as ב + מקום ("in place of"), לעולם, בתוך. The rest are
wrong: לומר ("to say") as ל + ומר, דברים ("things") as ד + ברים, the name כהנא as
כ + הנא, בנים ("sons") as ב + נים. A wrong match puts an occurrence under a
word it isn't.

The list already holds most prefixed spellings as they appear (דאמר, ליה),
which is why 2a reaches as far as it does.

**Guideline: 2a.** Our lookup never takes letters off.

### Guideline 3. Drop the entries that only Sefaria's prefix program found?

Sefaria made the first kind of link above with a program of its own that does
take prefixes off, so the list arrives with the mistakes Guideline 2 keeps out of
our lookup. It gives מאי eight entries spelled אי, and ליה the entry "Yah". We
can't stop that program; we can only throw away what it alone produced.

- **3a. Keep every entry the list gives.** Typing מאי then offers nine
  meanings, eight of them wrong.
- **3b. Drop an entry when its only link to the spelling comes from the prefix
  program.** Typing מאי then offers only מַאי. This alone leaves 12.9% of the
  ambiguous occurrences with a single entry.

The risk of 3b is dropping a right entry that only the program found. I have
not measured how often that happens.

**Guideline: 3b.**

### Guideline 4. Use Sefaria's hand-picked entries?

For 279 spellings, Sefaria chose one entry. Using the pick means every
occurrence of that spelling counts under that entry, and under no other.

- **4a. Use the pick.** It decides רבי, ליה, אלא, מאי, דאמר, נמי, הא, הכי,
  רבא, להו, which are among the commonest words in the Talmud. It leaves
  28.6% of the ambiguous occurrences with a single entry, more than any other
  rule here.
- **4b. Ignore it.** Every entry of רבי stays possible everywhere, so picking
  "to lie down, die" finds every Rabbi in the Talmud.

The pick is the same for every occurrence of the spelling, so it is sometimes
wrong in context. In a random sample of 100 occurrences that rely on it, judged
by me rather than by someone who reads the Talmud, I found:

- one clearly wrong: דמי in שפיר דמי ("it is fine") read as דְּמֵי I "to be
  dumb";
- one probably wrong: אבא in the name אבא שאול;
- three where הא, read as "this", could be the interjection "behold".

That is 1 to 5 wrong in 100. The sample is mostly the commonest words, so the
rarer picks are barely tested.

**Guideline: 4a.**

### Guideline 5. Use the passages to tell entries apart?

It looks as if the passage lists should say which entry is meant at each
place: a link from אמר to אֲמַר that lists Berakhot 2a:3 seems to say "at 2a:3,
אמר is אֲמַר". It doesn't. The program's links list every place the spelling
appears, and all of a spelling's entries nearly always carry the same list. So
the list names the right passage for 73.2% of occurrences found in the list,
which is the figure behind #382's "62% have a headword citing that very
passage". But it names it for the wrong entries just as often.

Jastrow's own quotations do say which entry is meant at a place, but they name
the passage for only 1.6% of occurrences, and the page for 2.6%.

- **5a. Use what little there is.** Where Jastrow quotes the passage under one
  entry, or where only one entry's list names it, take that entry. Together
  they settle up to 6.5% of the ambiguous occurrences.
- **5b. Ignore the passages.**

**Guideline: 5a.** It costs little and is right when it applies.

**Guidelines 3, 4 and 5 together** leave 56.1% of occurrences found in the list
with a single entry, against 30.6% with none of them. The other 44% are still
ambiguous, which is what Guideline 6 is about.

### Guideline 6. What happens to an occurrence that could be several entries?

Take אמר, with six entries and no pick. The reader types אמר and then chooses
"to say".

- **6a. It counts under every entry it could be.** Choosing "to say" finds all
  44,000 occurrences of אמר. Choosing "a lamb" also finds all of them. Nothing
  real is hidden, but choosing a meaning narrows less than it seems to.
- **6b. It counts under none of them.** Choosing a meaning finds only
  occurrences that are certainly that meaning. For אמר, that is none at all,
  which hides the commonest verb in the Talmud.
- **6c. It counts under every entry, but is marked as uncertain**, for
  example drawn fainter. The reader sees what is certain and what is only
  possible. This needs a second look for a match, which the search does not
  have yet, and the rule that each search term gets one colour constrains how
  it could look.

**Guideline: 6a for the first version,** and look at it before deciding on 6c.

### Guideline 7. How to show Jastrow's entries in the list of meanings?

Jastrow often has several entries for what a reader thinks of as one word.
רבי has seven, and six of them are other words that never mean "Rabbi" in the
Talmud.

- **7a. Show every entry, as Jastrow has them.** Simple, and honest about the
  data. The list for רבי shows seven lines.
- **7b. Merge entries that are really one word.** This needs a rule for which
  entries belong together, and Jastrow's numbering (I, II, ²) doesn't give one:
  אָמַר I and אֲמַר are one word in two languages; אָמַר II is a different word.
- **7c. Show the picked entry first and the others below it**, where Guideline 4
  gives a pick.

**Guideline: 7a,** then look at real words in the built search before choosing
7b or 7c.

**Guideline since 2026-11-28: 7b for the Hebrew and Aramaic entries of one
word** (אָמַר I and אֲמַר). Search counts them as one word, so narrowing finds it
in both languages. For a Hebrew and Aramaic overlay (#660), a word votes for its
line's language only when every entry it could be is in one language; a merged
pair, and any word still open between a Hebrew and an Aramaic entry, does not
vote. A word with one entry keeps its language, and the Mishnah and Gemara
labels give the overlay a second signal.

### Guideline 8. What about the 22% the list doesn't reach?

The spellings the list misses are spread thin: 45,636 different spellings,
the commonest 100 make up a quarter of the missed occurrences. Read by hand,
those 100 are:

| what it is | occurrences | examples |
|---|---|---|
| Verb forms the list lacks | about 36,000 | אומר, אמרו, אומרים, תניא, איתמר, היו, עושה |
| A word with a pronoun ending | about 26,000 | לה, בה, עליו, אותו, עצמו, אשתו |
| Plurals and feminines | about 8,000 | חכמים, נשים, טמאה, אסורה, טפחים |
| Names and set phrases | about 5,000 | רחמנא, חנינא, (סלקא) דעתך |
| Section markers | about 5,000 | גמ׳, מתני׳, וגו׳ |

So the gaps are inflected forms of words the list already has, not
abbreviations (2.3% of the gap, because this edition spells them out) or rare
spellings.

- **8a. Leave the gaps.** These words are still found by spelling, as now.
- **8b. Add entries by hand, commonest first.** Each one links a spelling to
  an entry Jastrow already has: אומר → אָמַר I, לה → לְ־, חכמים → חָכָם. 317
  spellings take the search to 85% of occurrences, 1,872 to 90%, 8,773 to 95%.
  This needs someone who reads the Talmud; my readings aren't reliable
  enough.
- **8c. Generate them.** Take common endings (ו, ה, יו, ים, ין, ות) and
  prefixes off a missing spelling and look up the rest. No hand work, but
  Guideline 2 shows how often taking letters off goes wrong, and it would
  read תניא ("it was taught") as תנא ("a teacher").

**Guideline: 8a for the first version and 8b after it,** in batches, each
measured with the report.

### Guideline 9. Use the vowels to tell entries apart?

The text the map shows already has vowels, Koren's, word for word the same
text as the search's.

The vowels can choose between a spelling's entries: an occurrence shown as
אִמַּר is "a lamb", and one shown as אֲמַר is "to say". The rule is to take the
entries whose own vowelled spellings (Jastrow's headword, its other headwords,
and the vowelled forms in Sefaria's list) match the occurrence's vowels, first
as shown, then with prefix letters and their vowels taken off (דְּאָמַר as
אָמַר). It only chooses among the entries the spelling already has, so it
cannot add a wrong one the way Guideline 2b would.

Of the occurrences with several entries, the vowels match exactly one entry for
41% (30% as shown, 11% with prefixes off), several for 38% and none for 21%. For
25% they settle an occurrence that nothing in Guidelines 3 to 5 does. With them,
**73.4% of occurrences found in the list come down to one entry**, against
56.1% without.

What they settle, among the commonest:

| spelling | as shown → entry |
|---|---|
| רבי | רַבִּי "Rabbi", 27,756 times |
| את | אֵת (object marker) 9,939, אַתְּ "you" 342 |
| אחר | אַחֵר "other" 1,162, אַחַר "after" 961 |
| דבר | דָּבָר "thing" 1,954, דְּבַר 355, דֶּבֶר "plague" 17 |
| אם | אִם "if" 4,599, אֵם "mother" 148 |

Where it goes wrong or does nothing:

- **Two entries with the same vowels stay ambiguous.** אָמַר I "to say" and
  אָמַר II "to be strong" are spelled alike, so אמר shown as אָמַר stays two
  entries.
- **An inflected form spelled and vowelled like another word's headword.**
  תְּנַן "we learnt" has the letters and vowels of Jastrow's תְּנַן "to smoke",
  and תֵּימָא "you might say" those of תֵּימָא, a bird. The vowels choose the
  wrong word. Sefaria picked an entry for both, which catches them, but the same
  can happen unseen in spellings with no pick.
- **Spellings with no vowelled form in the list**, such as ליה, נמי, משום: the
  vowels match nothing. Sefaria picked an entry for ליה and נמי.

Where Sefaria also picked an entry, the vowels choose the same one 84% of the
time. In the commonest cases where they differ, each is right in places: the
vowels for כְּרַבִּי "like Rabbi" (the pick is כְּרַב "to plough") and for סָבַר
"to think" (the pick is סְבַר "to show a bright face"), the pick for תנן and
תימא. So the pick stays first, and the vowels decide only what the pick and
Guidelines 3 and 5 leave open.

Costs: the search reads a text without vowels, so the file needs a second
table, keyed by the vowelled form: 7,740 forms, about 46 KB compressed, beside
the 0.4 MB of the first.

- **9a. Not now.**
- **9b. Use the map's vowels after Guidelines 3 to 5.** As above.

**Guideline: 9b,** on 2026-11-25, with Guideline 10 asked in the same answer.

### Guideline 10. Have a language model choose the entry at each occurrence?

Guidelines 3, 5 and 9 are three rules, each over noisy data, and each settles a
slice. A model reading the passage can weigh all of it at once: the vowels, the
words around it, the part of speech, what Sefaria picked. The rules then stop
being rules and become what the model is shown.

**How it would run.** A script sends the model a passage of a few segments,
vowelled as the map shows it, with the segments either side for context. For
each word in it that has more than one entry, it lists the entries from
Sefaria's list with the first words of Jastrow's definition, and marks
Sefaria's pick where there is one. The model answers, for each word, one entry
or "none of these". The answers go in a file keyed by occurrence, not by
spelling, so the same spelling can be different words in different places.

**Size and cost.** These are estimates, not measurements: I have not counted
tokens for vowelled Hebrew.

- About 82,000 segments, sent five at a time: about 16,000 requests.
- About 1 million occurrences have more than one entry. With their candidate
  lists and the context, about 60 to 75 million tokens in and 10 to 15
  million out.
- Claude Haiku 5.5 ($0.10 per million in, $0.50 out): **about $15**, half that
  through the Batch API, which returns within a day. Sonnet 5.5 is twenty
  times the price (about $300), Opus 5.5 forty times (about $600).
- The answers file: perhaps 2 MB compressed, beside the text's 4.1 MB, against
  0.4 MB for a table keyed by spelling. This is a guess.

The money is small. What it would take is mostly the checking:

1. **A test set we already have.** Where Jastrow quotes a passage under one
   entry, it says which entry is meant there (Guideline 5): about 23,000
   occurrences. The model's answers can be scored against those, by spelling,
   before anyone reads anything.
2. **A pilot.** 200 segments through Haiku and through Opus, scored against
   Jastrow's quotations and against each other. Where the two models agree is
   no proof (they can share a mistake), but where they disagree shows where
   Haiku is weak.
3. **A reader of the Talmud** judging about 100 occurrences drawn at random.
   Neither the models nor I can stand in for that.

What it does not change: **it cannot find an entry the list lacks.** For the 22% the list misses
  (Guideline 8), the model could choose among entries proposed by taking letters
  off, which is Guideline 8c with a reader in place of the rule. That is a
  second step, scored the same way.

**Without the word list.** The model can also work from Jastrow alone. It reads
the passage and names, for each word, its dictionary form with vowels and a
gloss (אוֹמֵר → אָמַר "to say"). A script looks that form up among Jastrow's
headwords, which are in Sefaria's download apart from the word list; where
several headwords share it, the model chooses among them with their
definitions, as above. This differs from the version above in three ways:

- It needs nothing from the word list, so the program-made links (the first
  kind, the ones that are often wrong) never enter. The hand-picked entries
  could still be shown to it as a hint, or left out.
- It reaches the 22% the list misses (Guideline 8) in the same run, since the
  model names the dictionary form whether or not the list has the spelling.
- It can fail in a way the list cannot: a dictionary form spelled or vowelled
  differently from Jastrow's headword finds nothing, and a model can name a
  word that is not there. How often is what a pilot measures.

The test set from Jastrow's quotations serves both versions.

Choices:

- **10a. Keep the rules** (Guidelines 3 to 5 and 9b) and stop there.
- **10b. Run the pilot first,** then decide on the whole run from its scores.
- **10c. Rules first, model for what they leave open.** The rules settle 73%
  of occurrences cheaply; the model reads only the rest, about 400,000.

**Guideline: 10b,** on 2026-11-25, through Claude Code's own Haiku agents, which
suit 200 segments but not 16,000 requests. Both versions ran on the same 200
segments, and the version without the word list was not shown Sefaria's picks.

### What the pilot found

`scripts/talmud/model-pilot.ts` drew 200 segments at random from the 7,402
where Jastrow quotes at least one occurrence that the list gives several
entries for. They hold 6,248 words of two letters or more. Haiku agents
answered them in batches of 20 segments. The version without the list ran in
two rounds: first naming each word's dictionary form, then, where several of
Jastrow's entries share that form, choosing among them.

The test is the 418 occurrences in these segments that Jastrow quotes under one
entry. For 324 of them the list gives several entries, so something has to
choose:

| On the 324 | right | wrong: an entry with the same letters as the right one | wrong: another entry | no entry given |
|---|---|---|---|---|
| Rules (Sefaria's pick, else the vowels) | 42.6% | 6.5% | 2.2% | 48.8% left undecided |
| Model, with the word list | 78.1% | 17.6% | 4.0% | 0.3% |
| Model, without the word list | 71.3% | 16.0% | 10.8% | 1.8% |

What this says:

- **The model decides everything, about as well as the rules decide half.**
  Where the rules decide, they are right 83% of the time; but they leave half
  undecided. The model with the list is right 78% of the time on all of them.
- **The word list adds seven points.** Both versions make the same kind of
  mistake about as often; the version without the list makes nearly three times
  as many of the other kind (below).
- **Most mistakes pick a twin of the right entry,** one spelled with the same
  letters: Jastrow's numbered entries (חָמֵץ I or II, חוּץ I or II), or the
  Hebrew and Aramaic entries of one word (אָמַר I for אֲמַר, לָא I for לֹא).
  Counted as right, that would give 95.7% with the list and 87.3% without. But
  not every pair of twins is one word: שְׁמַע I is "to hear", שְׁמַע II is "the
  Shema". This is Guideline 7b's question,
  which entries belong together, met from the other side.
- **Without the list, the model often names a neighbour of Jastrow's entry:**
  the Hebrew word where Jastrow has a separate Aramaic one (הֲלָכָה for
  הִלְכְתָא, אוֹנֶס for אוּנְסָא), or the root where Jastrow has the noun (צָנַן
  for צוֹנָן). Of the forms it named that are no headword at all, the commonest
  are לֵיהּ (40 times; Jastrow files it under לְ־), causative verbs given as
  they stand (הֵבִיא, הוֹדִיעַ; Jastrow files them under the root) and words with
  a prefix left on (מִשּׁוּם).
- **The two versions agree on 70.3%** of the 5,193 words the list has.
- **Without the list, the model reaches words the list lacks.** In these
  segments the list lacks 1,055 of the 6,248 words (16.9%); the version
  without it names an entry for 88% of them. Nothing checks those answers:
  Jastrow quotes under an entry only words the list has.

How far to trust this:

- The test is small, and some words repeat in it: חָמֵץ in Pesachim 28b:3
  counts four times. A few words move these figures by points.
- The segments were picked because Jastrow quotes them, and his quotations lean
  to rarer, harder words. The Talmud as a whole has more easy words.
- The test is sometimes wrong itself: מֶלֶךְ "king" in Megillah 11a:7 is filed
  under the verb מָלַךְ, and הֵם "they" under הוּא. In Berakhot 2a:8, קְרִיאַת שְׁמַע "the
  reading of the Shema", it files שְׁמַע under I, "to hear"; both versions chose
  II.
- Only Haiku ran. Opus, which the plan above meant to run alongside it, did
  not.
- **The cost estimate above is probably low.** The agents used about 1.6
  million tokens for the 3,633 words the version with the list chose among,
  about 430 a word, against the 70 to 90 assumed above. Those counts include
  each agent's own instructions, so they overstate what the API would charge,
  but probably not by five times. On Haiku the whole run would still cost tens
  of dollars, not hundreds; a count through the API's token counter would
  settle it.

### The mistakes, read one by one

I read the 71 occurrences the version with the list got wrong, checking the
passage where it was in doubt. This is my reading, not a scholar's:

| What went wrong | occurrences | examples |
|---|---|---|
| The model's meaning is right; the test is wrong | 17 | חָמֵץ "leaven" ×6 filed under the verb; חוּץ "except" under "to squeeze in"; שָׁנָה "year" in מִדֵּי שָׁנָה בְּשָׁנָה under "to repeat" |
| The same word under another heading: Hebrew or Aramaic form, a spelling variant, a duplicate entry, the noun or the verb of one root | 41 | אָמַר I for אֲמַר; לָא for לֹא; קְנָס for קָנַס; סְאָה for סְאָה ² |
| A wrong meaning | 12 | כַּבְרִיתָא "sulphur" read as "like a Baraita"; לַסְּפָר "the border" read as "the barber"; כְּמִין חוֹמֶר as *kal va-ḥomer* |
| No answer | 1 | |

The test is wrong this often because of how it is made: when Jastrow quotes a
passage under an entry, every word in it spelled like that entry counts as an
instance of it. In Pesachim 28b:3 he quotes the verb חָמֵץ, so all four nouns
count as the verb.

So the model gives a wrong meaning for about 4% of these hard words. What a
reader would notice depends on the middle row: the search can treat the
headings of one word as one entry, Guideline 7b, and then those 41 are right.

The figure does not carry over to the whole Talmud. The test words lean to rare
words; common words that the list gives several entries for are mostly pairs like אמר and
לא, the middle row. A random draw from the whole Talmud, not from Jastrow's
quotations, is what would measure it, and that is the reader's 100.

### Guideline 11. What next?

- **11a. Run the version with the word list over the whole Talmud.** The most
  accurate.
- **11b. Run the version without the word list.** Seven points less accurate
  on the hard words, but it reaches the 17% the list lacks.
- **11c. Settle which twins are one word first** (Guideline 7b), then run
  whichever version. Most of the model's mistakes are between twins, so this
  decides how much of what is left matters to a reader.
- **11d. Have a reader of the Talmud judge 100 occurrences first,** as step 3
  above planned, before anything runs at scale. The test here only covers
  words Jastrow quotes.

My recommendation: 11d, then 11b. A reader's judgement is what the test set
cannot give, and 11b reaches more words.

**Guideline: 11d, then 11b,** on 2026-11-25. The 100 are to be drawn from the
whole Talmud, so that they measure it.

### A random passage, word by word

What a reader would meet, measured by drawing 40 segments at random from the
whole Talmud (`model-pilot.ts prepare-whole`) and running the version without
the word list on all 875 words of two letters or more. I read every word's
heading and the start of its definition; one reader, so take a point or two
either way.

| | words | right meaning | wrong meaning | no heading |
|---|---|---|---|---|
| All | 875 | 92.6% | 1.6% | 5.8% |
| Spellings found 1,000 times or more in the Talmud | 378 | 95.0% | 1.1% | 4.0% |
| 100 to 999 times | 232 | 90.5% | 3.9% | 5.6% |
| 10 to 99 times | 173 | 93.1% | 0 | 6.9% |
| Under 10 times | 92 | 87.0% | 1.1% | 12.0% |

Within one segment, the share right runs from 76% to 100%, 93% in the middle.

- **Rare words are labelled about as well as common ones, but go unlabelled
  more often.** Of the 92 rare words one was wrong (דִּלְעַבְדֵּיהּ "to do to
  him" read as "slave"); eleven got no heading.
- **The commonest small words are the easy part.** Spellings found 1,000 times
  or more are 43% of the words on screen (לֵיהּ and לַהּ under לְ־ "to", לָא,
  אֵין, קָא, אָמַר), and are right 95% of the time.
- **Rabbis and other names were right every time:** רַבִּי, רַב, רַבָּנַן and
  רָבָא 29 times, and the sages' names.
- ***Kal va-ḥomer*** was tested apart, on 40 segments drawn from the 505 that
  hold it: 41 occurrences. The version with the list chose קַל II "light" and
  חוֹמֶר I "importance" every time. The version without it chose קַל II every
  time, but filed חוֹמֶר under the verb חָמַר I "to be weighty, stringent"
  40 times and found nothing once: it spelled the word חֹמֶר, without the ו, and the lookup by spelling found only
  the verbs. Right meaning, wrong heading.
- **The wrong meanings are few, but one is loud.** בָּרוּךְ "blessed", found
  1,211 times, goes to Jastrow's entry for "the neck of an animal" (named
  after the blessing before slaughter); "blessed" is under the verb בָּרַךְ.
  The word list has only the wrong entry, so both versions make this mistake.
  The others: רְאָיָה "proof" under the name Reaiah (×3; Jastrow spells proof
  רַאֲיָה), לְשׁוּם "for the sake of" under "to place" (×2), prefixes taken for the
  word (לְדָבָר as "to", כְּשֶׁהוּא as כַּשׁ), לְכִדְתַנְיָא "as it was taught" as
  "falsehood", and לְאֵיתוֹיֵי "to include" as "there is".
- **Most of what goes unlabelled is the lookup's fault, not the model's.**
  The model names a form Jastrow files elsewhere: מִשּׁוּם "because" (8 here,
  5,378 in the Talmud), אוֹתָן "them", causative verbs such as הֵבִיא and
  הוֹלִיד that Jastrow files under the root, כּוּ׳ "etc.". Telling the model
  how Jastrow files these, or trying the root and the full spelling when the
  form finds nothing, would recover most of them.

The reader's 100 are drawn at random from these 875 words (`model-pilot.ts
read` writes them), for Danyel to judge.

### Before the full run: small words, and the lookup

**Guideline since 2026-11-27:** leave the commonest small words out, and fix the
lookup before the full run.

**The small words** are `SMALL_WORDS` in `model-pilot.ts`: 81 spellings of
pronouns, prepositions, negations, conjunctions and other particles found 1,000
times or more, each as written with its prefixes (לא, ולא, דלא, ליה, אין, ואין,
מאי, במאי…). They are 19.0% of the Talmud's words. They are neither clickable
nor searchable, and the model is not asked about them, though they stay in the
passage it reads. The list goes by letters, so a spelling that is also a common
word of substance stays off it: עם "with" and "people", אם "if" and "mother",
אף "also" and "nose", אל "to" and "God".

**The lookup.** When the form the model names is not one of Jastrow's
headwords, it now tries, in order, the spelling with ו for the *ḥolam* and
*qubbuṣ* (חֹמֶר → חוֹמֶר), then the letters as before, then the letters one ו
or י away, then a root (a causative verb without its ה and י, so הֵבִיא → בוא
and הוֹלִיד → ילד; a passive participle without its ו, so מָהוּל → מהל), and
last the letters with a prefix off. Whatever these steps find goes back to the
model to confirm, so it can still answer "none fits". Two forms are sent by
hand: בָּרוּךְ "blessed" to the verb בָּרַךְ, and מִשּׁוּם "because of" to
שׁוּם II, where Jastrow has it far down the entry, past the start of the
definition the model is shown.

On the 40 random segments, by my reading:

| | right meaning | wrong meaning | no heading |
|---|---|---|---|
| Before | 92.6% | 1.6% | 5.8% |
| After | 96.0% | 1.5% | 2.5% |

- Of the 37 words whose named form found nothing, 27 now get a heading. 24 of
  them are right: every מִשּׁוּם, הֵבִיא, הוֹלִיד, הַאֲכִיל, קִידֵּשׁ, לְמַאי,
  בְּהֶדְיָא. Three are wrong: כּוּלָּן under an entry with no definition,
  בְּעוּלָה "married woman" under "mistress, owner", and the obscure כְּרָבֵי.
- בָּרוּךְ is right in all four places, and אוּמּוֹת "nations" twice, which the
  model had turned down, now finds אוּמָּה by its full spelling.
- What is still without a heading: the model turned down 21 words, among them
  אוֹתָן "them" and the abbreviation כּוּ׳, and one form found nothing.
- *Kal va-ḥomer*: *ḥomer* goes to the noun חוֹמֶר I in all 44 places, against
  the verb before.
- On the 324 hard words of the first pilot, the version without the word list
  is right 71.3% of the time, as before: the fix helps the words that found
  nothing, and hard words found something already. Among the words the list
  lacks, the share it reaches an entry for rises from 88.0% to 91.6%.

The new candidates were answered by Haiku agents, as in the pilot.
`model-pilot.ts lookup` now writes only the items not yet answered, and an
answer counts only while the entries it chose among are still the ones found.

### The full run

**Guideline since 2026-11-27:** through `claude -p` on Danyel's subscription, Haiku,
with the small words left out as above.

`model-pilot.ts prepare-all` writes every segment holding a word the model is
asked about, 81,768 of them, in batches of 20 as in the pilot: 4,090 requests
in the first round. By the pilot's share of words that need a second round,
that round adds about 2,400 more. `scripts/talmud/model-answer.ts` sends each
batch not yet answered as one request, a few at a time, and stops at the first
failure; run again, it carries on.

**Stopped on 2026-11-28 at 604 of the 4,090 batches** (12,044 segments). The
model answered 99.6% of the words asked; the 985 it missed are the tails of 57
long segments. But 47% of the answers name a form several entries share, so
they wait on the second round, which would add about 3,100 requests, not 2,400.
And the model barely uses the passage: 88% of words get the same form as every
other occurrence of the same vowelled word, and most of the rest is the model
disagreeing with itself (דִּכְתִיב as כְּתַב 264 times and כָּתַב 213), not the
word meaning something else.

### Guideline 12. One round, with the English in the question

The second round exists only because the version without the list does not see
the entries. The English translation, which states the sense outright (שַׁפִּיר
דָּמֵי "it is fine"), was never shown at all. Two versions put both in one
round:

- **12a. One pass.** Each passage with its English, and for each word its
  entries: Sefaria's list for the spelling and Jastrow looked up by the word
  itself, Sefaria's pick marked as a hint. The model chooses one, or names the
  form when none fits. Only the small words and words with one possible entry
  are left out; a pick is not trusted on its own, since it is what reads דמי as
  "to be dumb".
- **12b. Per spelling for the common forms.** The Talmud has 108,200 vowelled
  forms, but the 8,980 seen 20 times or more hold 83% of its words. Each common
  form is asked about once, in five of its passages with their word-for-word
  English, and answered with one entry for all of them or "depends". The rest,
  and the forms that depend, go through 12a. For the whole Talmud that is about
  225 requests for the common forms and 700 for the rest.

**Guideline since 2026-11-28: pilot both** on the first pilot's 200 segments,
scored against Jastrow's quotations beside the first pilot's answers:
`model-pilot.ts prepare-english ~/data/torahmap/talmud/model-pilot <folder>`,
then `model-answer.ts <folder>` (41 requests), then `score-english <folder>`.

**What the pilot found** (2026-11-28; 2.6 million tokens in, 0.65 million out).
On the 303 quoted occurrences with several entries in the list, small words
left out of every version since the new ones do not ask them:

| | right | wrong, same letters | wrong, other |
|---|---|---|---|
| First pilot, with the list | 78.9% | 16.8% | 4.0% |
| First pilot, without it (two rounds) | 70.6% | 16.2% | 11.6% |
| 12a, one pass with the English | 78.2% | 16.8% | 4.3% |
| 12b, per spelling with the English | 74.6% | 20.1% | 5.0% |

- 12a matches the version with the list in one round, and also reaches the
  words the list lacks. The English does not move the score on this test.
- 12b is behind. Of the 504 words where it and 12a disagree, 123 are an entry
  and the one Jastrow marks "same as" it (רַב II and רַב); most of the rest
  are inflected forms its few passages misread (בְּאוֹתָהּ as אַתָּה "you"). It
  answered "depends" for only 21 of 1,219 spellings.
- In every version the largest error is an entry with the same letters as the
  right one, mostly Jastrow's Hebrew and Aramaic entries for one word. Whether
  those count as one word for search (Guideline 7b) decides most of what is
  left.
- 12b groups spellings by `pointedFold`, which drops the mappiq and the ׳
  mark, so לַה׳ "to the Lord" fell in with "to her". 41 of the 1,219 groups
  hold a second printed word, nearly all the same word with and without a
  dagesh; this does not account for 12b's lower score.


### Guideline 13. Settle the easy words first, and ask the model only about the rest

Asking the model about every word pays for many words that need no reading.
Settling those first buys two things. The first is consistency: the model files
one word two ways (רַבִּי under רַבִּי and under רַב), and a word settled once
cannot be. The second is volume: 12a on every passage would be roughly 270
million tokens in, scaled from its share of the pilot. So each word goes
through cheaper steps first, in this order, and reaches the model only if none
settles it. All shares below are of all the Talmud's words.

1. **Small words** (the list in "Before the full run"): left out of the
   search, so never tagged. 19.0% of words.
2. **Words with one possible entry** (`possibleEntries` in `model-pilot.ts`).
   The entries are Sefaria's list for the word as written, without the entries
   only its prefix program found (Guideline 3b), and Jastrow's headwords
   spelled as the word is; of these, only those whose spellings carry the
   word's vowels, as written or with prefix letters taken off. An Aramaic entry
   counts as its Hebrew twin (7b), and a bare cross-reference (יָמִים, "v.
   יוֹם") as the entry it points to. When one is left, it is the answer.

   Measured on the full run against the model's answers in context: it
   settles 32.8% of all words, and the model agrees on 87.9% of the 98,000 it
   answered. Judged by passage, about a quarter of a random 50 disagreements
   are the step's errors, so it is about 97% right. The rest are entries
   Jastrow gives a form of its own (צָרִיךְ, אָסוּר), words he files where the
   model would not (מוּתָּר under נָתַר), or the model's errors. Its errors are
   homographs the list knows one side of: תְּנַן "we learned" under "to
   smoke", דָמֵי "is like" under דָּמִין, בְעִיר "in a city" under "cattle",
   and בָּרוּךְ. They gather in common forms (the 500 commonest kinds hold 57%
   of the disagreements), so the step's commonest forms are read as the
   table's are, and those it gets wrong become the table's exceptions.

   Each narrowing was measured on its own: taking prefixes off the unvowelled
   spelling finds other words (בְנוֹ "his son" under נוּ), and so does
   Jastrow's lookup guessing at roots; without the vowels, the step settles
   24% of words and agrees on 71%.
3. **A table of the commonest forms that are left.** Before steps 1 and 2 take
   their share, the top 100 forms that are not small words hold 18.5% of all
   words, the top 500 33.4%, the top 1,000 40.9%; what they hold after step 2
   is measured first. The full run's 604 batches already answer most of these
   forms in context. Where its answers for a form agree almost always (in half of the run, 481
   forms seen 20 times or more got the same answer at least 98% of the time,
   compared by letters), that answer, looked up to its entry,
   goes in the table. Claude reads only the forms where they disagree: their
   entries and a handful of passages with their English, and writes down the
   entry or "depends", with a short note. The table is checked into the repo,
   so it can be read and corrected.

   12b, one answer per spelling from five passages, trailed 12a and said
   "depends" for only 21 of 1,219 spellings, so a table is likely to be too
   sure of itself. It has to beat 12b on the same 200 segments before it grows
   past 100 forms.

   **The first 100, 2026-11-28** (`scripts/talmud/common-forms.json`; drafted
   by `model-pilot.ts draft-table`, judged by `sample-table`). After steps 1 and
   2, the commonest 100 forms left hold 12.7% of all words, 500 hold 20.8%,
   and 1,000 hold 24.7%; so steps 1 to 3 settle about 64% of words before the
   model. The run's answers could not fill the table by vote: a form the model
   names often reaches several entries (אמר has several), so "agree" and
   "depend" were mostly naming noise, and for many forms the right entry is not
   among the word's listed ones (אָמְרוּ lists only אִימַר "to retract", תַּנְיָא
   only "tale"). Claude chose every row's entry by reading, from any of
   Jastrow's entries; three abbreviations (וְגוֹ׳, וְכוּ׳, כוּ׳, "etc.") are
   small words. A row's note says when it does not hold, for step 4: רַב
   after a noun is "great", שְׁמַע after קְרִיאַת is the Shema.

   Scored: on the 200 segments the table's forms are quoted only 20 times,
   where it matches 12a and beats 12b (65% right against 30%, the rest Hebrew
   and Aramaic twins in all three), too few to settle anything. Claude judged
   25 rows at random, each in a random passage: 24 right, and שָׁאנֵי "is
   different", filed under "to repeat", was moved to "to change". Only 1,160
   of the 5,370 forms seen 20 times have 10 or more answers in the 604
   batches, so going past the first few hundred forms needs more of the run.
4. **Rules on a neighboring word**, written by hand where a form depends but a
   neighbor settles it: a title (רַבִּי, רַב, רַבָּן, בַּר) before a name is the
   title, never "many" or "son". Counting pairs in the full run's answers found
   few such rules (2–3% of words), because it had too little data and the
   model's two filings of one word hid them, so these are written, not learned.
5. **The model, one pass in context** (12a), for what is left. Each passage
   lists entries only for the words still open, so a request is mostly the
   passage itself.

Sefaria's picks (Guideline 4a) and the vowel match (9b) settle no word on their
own here; they are shown as hints to Claude in step 3 and to the model in step
5, since a pick is what reads דמי in שַׁפִּיר דָּמֵי as "to be dumb".

**Where one answer per form goes wrong.** A per-form mistake repeats at every
occurrence and nothing flags it, so steps 2 to 4 give each form a default that
occurrences can depart from, not a final answer. The known ways it fails:

- **A minority meaning vanishes.** If שַׁפִּיר דָּמֵי "it is fine" and דָּמֵי "blood,
  price" share a form, narrowing to the rarer meaning finds nothing and the
  commoner one finds both. 12b said "depends" for only 21 of 1,219 spellings,
  so a per-form answer leans toward too much certainty. Guard: a form whose
  answers in the full run's 604 batches split (in context, compared by
  letters, beyond the model's known two filings of one word) is marked
  "depends", whatever the table says.
- **Names that are also words:** אַבָּא "father" and אבא שאול, רַבָּה a name and
  "great", בַּר "son" in names. Guard: step 4's rules on the next word.
- **One form, two languages:** a form in the Mishnah (Hebrew) and in the Gemara
  (mostly Aramaic) can be different entries. The English marks each segment's
  *MISHNA:* and *GEMARA:*, so the default is per form and part.
- **Bible quotations** use a word in its biblical sense. A quotation is found
  by matching the Tanakh's text, and its words are handled apart (below).
- **What counts as one form.** Too coarse merges words, as 12b's `pointedFold`
  put לַה׳ with לַהּ; too fine splits one word by a dagesh. The key keeps the
  mappiq and the ׳ mark and folds only the dagesh.
- **The checks can miss it.** A few wrong common forms move many words at
  once, and Jastrow's quotations are not a random sample, so the final check
  draws occurrences at random from the whole Talmud.

**Ideas from a brainstorm, to measure.** Five agents, three of them without
this document, looked at the problem on 2026-11-28. Their ideas not already
here:

- **Data that may already exist.** The Comprehensive Aramaic Lexicon (CAL,
  Hebrew Union College) has the Talmud's Aramaic parsed with lemmas, by
  request; its own blog notes uncorrected typos, and it leaves out the Hebrew
  passages. Dicta has a lexicon of Aramaic word forms, also by request.
  TalmudLab's talmud-word-translation (GitHub, last changed 2021) built
  Jastrow candidates from these for one tractate, Meilah, and stopped; it lists
  candidates, not the entry meant. Danyel expects neither to share: CAL has not
  changed in about a decade and its maintainer has retired, and Dicta has been
  hesitant before. A long shot, not a step.
- **A classifier from the answers already paid for.** Train a small classifier
  on the full run's 244,000 answers, with the neighboring words and the
  English as features, to choose among a word's entries; send step 5 only what
  it is unsure of. It copies the model's habits, so it is scored on Jastrow's
  quotations, which it never trains on.
- **Bible quotations carry the Tanakh's tags.** A quoted verse's words take
  their lexemes from the Tanakh's data, mapped once to Jastrow's entries.
- **Jastrow's own phrases.** His definitions quote about 58,000 multi-word
  phrases; matched into the text, they settle idioms such as דבר אחר.
- **A fallback with no dictionary.** Group a word's forms by rule and let the
  reader untick the wrong ones. It gives up narrowing by meaning, so it is only
  for forms none of the steps reach.

**How each step is checked.** Every step is scored on the 200 segments of the
first pilot against Jastrow's quotations, as the pilots were: how many words it
settles and how often it is right. That includes step 2, whose single-entry
words the pilots never scored. A table error repeats at every occurrence of its
form, so the table is also judged by occurrence: Danyel reads a sample of the
table's rows with a passage for each, and at the end a random 100 occurrences
of the finished tagging are judged, as the reader's 100 were.

**The order of work.**

1. Steps 1 and 2 as a script, with the form key above and the Mishnah and
   Gemara split, scored, with their share of words; and 7b applied, merging an
   entry with the one Jastrow marks it "same as" (his language note), and
   rescoring the pilots with merged entries counted as one.
2. From the 604 batches, the forms whose answers split, marked "depends".
3. The table for the 100 commonest forms left, scored against 12b on the 200
   segments, and Danyel's sample. The next 400 follow only if both hold up.
4. The neighbor rules found while writing the table, and the Bible quotations.
5. The classifier, scored; then step 5 on a sample of what it is unsure of,
   then on all that is left.
6. The random 100 on the finished tagging.

**Open:** how many of
the top forms "depend"; how many words reach step 5; whether 500 forms is
where the table stops paying.

## The plan

1. Tag every word through Guideline 13's steps. Most words are settled by
   their form, so the file links forms to entries and lists the occurrences
   that differ, beside a list of entries; its size is measured once the steps
   have run.
2. The Talmud gets its own dictionary search through the slot the Tanakh's
   uses (`ExtraMode` in `packages/search/src/extraMode.ts`), with no change to
   the shared search.
3. Look at it with real words, then settle 6c and 7c.

## Other uses of the same data, later

Both wanted, neither started:

- **Jastrow's definition in the word popup** (#659).
- **A Hebrew/Aramaic overlay** (#660). Jastrow marks Aramaic entries "ch."
  and biblical Hebrew ones "b. h.". For 14.7% of occurrences found in the
  list, every entry carries such a note. If an entry with no note is read as
  Hebrew, which is plausible but not checked, 64.9% have entries that agree on
  one language.

## Open questions

- How often Sefaria's picks are wrong in context. A sample drawn by spelling
  rather than by occurrence, judged by a reader of the Talmud, would say.
- How often Guideline 3b drops a right entry.
- With 9b, how often the vowels choose wrong.
- Whether an entry with no language note in Jastrow is Hebrew.
