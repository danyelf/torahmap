# One file of the prayer service, for the liturgy map and the siddur's animation

Status: design, waiting for Danyel's approval; nothing built (#799).

## The problem

Two pages show the prayer service, and each has its own copy of it.

| | Liturgy map | Animated siddur |
|---|---|---|
| Text | Koren | Daat |
| How quotes are found | matching words | Sefaria's hand-made links |
| What is said when | paragraph numbers in `scripts/liturgy/build.py` (#866) | `scripts/siddur/sections.txt` |

So they disagree. At 101 of the animation's 340 stops the liturgy map does not have the verse. Each
page also needs a search to find its place on the other. And #866's paragraph numbers go silently
wrong if a paragraph is added to the text.

**The goal, from Danyel:** it is trivial to go back and forth between the animated view, the Tanakh map
and the liturgy map, and to flip between animations the way we flip between days.

## Decided by Danyel

- Koren's text for both, with quotes found by matching words and corrected by hand.
- The text and its notes live together in one CSV file in the repo, edited by hand.
- One consistent data flow; one file may be generated from another.
- The way to choose an animation is built now. Only Shabbat morning plays at first.
- Three steps, the list of what is said when first.
- Of two verses with the same words, the one near what is being said, else the earlier (#833).

## The file

`scripts/liturgy/service.csv`: a row for each paragraph, in the order the books print them. The five
days use 7,050, about 2.9 MB. It is filled once from Sefaria's Koren. After that it is the source, and
the download, `download.sh`, and the matching of the Hebrew to the English edition all go.

| Column | Holds |
|---|---|
| `section` | The book and section, as Sefaria names them |
| `part` | Only where a day says some of a section and then something else: before the Amida, the Amida, after it |
| `ref` | The paragraph's number on sefaria.org, only for the link to it |
| `english` | A header's English name, or the instruction printed there |
| `when` | When it is said, if not always. Several are separated by `;`, and any one is enough |
| `text` | The Hebrew |

For example, with the text shortened:

| section | english | when | text |
|---|---|---|---|
| Shabbat Amida | | | ברוך אתה יהוה אלהינו ואלהי אבותינו… |
| Shabbat Amida | On Shabbat Shuva: | Ten Days | זכרנו לחיים מלך חפץ בחיים… |
| Festival Amida | During the Leader's Repetition… | Shacharit; Minha | מודים אנחנו לך… |

**A day** stays a short list in `build.py`: its services, their sections in order, and two lists of
occasions, those it says and those it marks. Whatever has another `when` is left out.

| Day | Says | Marks |
|---|---|---|
| Weekday | Weekday | Monday; Monday and Thursday; Psalm 27's season |
| Shabbat | Shabbat; ordinary Shabbat | Psalm 27's season |
| Yom Tov | Yom Tov; Sukkot; Psalm 27's season | Shabbat → "on Shabbat"; weekday Yom Tov, Monday → "not on Shabbat" |
| Rosh Hashanah, Yom Kippur | | Monday |

A service is an occasion too, so the festival Amida's Minha paragraphs appear at Minha only.

**This covers everything #866 lists.** Its numbers make 123 passages, and I read how every day and
service treats each one. All fit one `when`. "Shabbat" needs two labels: most of what Shabbat says is
marked on Yom Tov, but Kiddush, one Haftara blessing and Av HaRahamim are not said when Yom Tov falls on
Shabbat.

**The build stops** when a `when` is not a known occasion, when a day names a section or part the file
lacks, or when an instruction names an occasion (Hanukkah, Rosh Hodesh and so on) and neither it nor the
paragraph after it has a `when`. The rows where that is right, such as a paragraph that mixes days, say
`always`. The last check covers only the siddur for now: the High Holiday books are full of such
instructions, and sorting them is #873.

## Quotes

Matching stays as it is in `quoted()`, with #833's rule for ties. Corrections go in
`scripts/liturgy/quotes.csv`, which replaces the `QUOTES` list in the code:

| words | verse | section |
|---|---|---|
| נתן לשכוי בינה | Job 38:36 | |
| אתה הוא יהוה אלהינו | *(none: chance)* | |
| לפני יהוה | Psalms 95:6 | Preparation for Prayer |

**This differs from the comment on the issue,** which put corrections in a column of the main file. The
same phrase is said in every Amida, on every day, so by phrase it is written once. `section` is for words
too common to match everywhere.

It starts with the 44 verses to add, #833's ten phrases and `QUOTES`' seven. The suggestions in
[quotes.md](2026-12-28-shared-service/quotes.md) are the list to work from.

## The data flow

```
service.csv + quotes.csv  -->  build.py  -->  public/data/liturgy/<day>/   the liturgy map
                                         -->  public/data/siddur/           the animations
```

The animation's file is made from the same sentences as the day's map, so its words, line breaks and
quotes are the map's. **A stop is a run of consecutive verses of one chapter within a prayer**, so a psalm
said whole is one stop, as now. By a rough count that makes about 260 stops, against 340 today; a stop for
every quoting sentence would make about 640. The file plays the day's unmarked paragraphs, without the groups in `collapse.json`
(prayers said on occasion, such as Mi Sheberach). That should match what `sections.txt` leaves out
today; the differences get read one by one.

The six parts of the service that color the animation stay. `build.py` lists which sections each covers.
The section names above the words become Koren's.

`scripts/siddur/`'s generator, `sections.txt`, `words.ts` and the Daat download go.

## Going between the pages

A stop is named by its first sentence on the liturgy map, not by a count of stops:

```
/liturgy/?day=shabbat&at=shacharit.120
/siddur/?day=shabbat&at=shacharit.120
```

- **Animation ↔ liturgy map:** the same `day` and `at` on the other page. A sentence inside a
  stop opens that stop, and one that quotes nothing opens the next.
- **Either ↔ Tanakh map:** by the verse, as now.
- **Day to day:** the liturgy map's day picker, on the siddur page.

## Steps

Each is a pull request that can be looked at alone.

1. **The file**, in #866, replacing its numbers. Check: the liturgy data comes out the same as #866's,
   byte for byte.
2. **The quotes:** #833's rule and `quotes.csv`. Closes #833. The liturgy map gains and loses verses; the
   changed ones are listed in the pull request.
3. **The animation:** Koren's text, the shared links, the day picker. The stops change, so it needs
   Danyel to watch it.

## Approaches

**Tying the notes to the text**

- **Together in one file (chosen).** Nothing has to be matched. Sefaria's later corrections to Koren no
  longer arrive by themselves.
- **By opening words, in code.** Works for 114 of 121 passages; the rest need more rules.
- **By paragraph number (#866 today).** An added paragraph shifts every number after it, silently.

**CSV or JSON:** CSV (chosen) opens in a spreadsheet and shows a changed paragraph as one changed line.

**The siddur's data**

- **Its own file from the same build (chosen).** The page's code barely changes, and it loads only what
  it plays.
- **The page reads the liturgy map's files.** About 123 KB instead of 57 KB compressed, and it would work
  out the stops in the browser.

## My calls, to correct

- Stops merge consecutive verses, and the six parts and their colors stay.
- The picker lists only days that have an animation, so with one it stays hidden.
- When Yom Tov gets an animation, it plays the weekday version: only one of the two can be said.
- Paragraphs that mix days are not split now. The file makes it possible later.
- The other hand-kept lists in `build.py`, such as refrains and prayers without headers, stay there.

## Not in this work

Marks for Rosh Hashanah and Yom Kippur (#873), and more animations (#793). Both become edits to the
file and to a day's lists.
