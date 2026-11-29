# Keeping the people Sefaria leaves undated (#467)

Status: design, waiting on Danyel.

## The problem

The Dating and Rabbis overlays only show people Sefaria gives a generation. `scripts/talmud/dating.ts`
throws out every other tag, so Rav Safra (named in 134 passages), Choni HaMeagel and Beit Shammai
are not highlighted, not listed when a passage is pinned, and not pickable in Rabbis. This is also
the first step toward #581 (people who aren't rabbis, women especially) and #468 (a hand-edited
file that adds the dates Sefaria lacks).

## What the dump shows

Measured on the local dump (October 2026), counting only tags on the Aramaic text the map shows.
Each person's category comes from Sefaria's `is-a` links between topics, which
`sefaria-dating-facts.py` does not read yet.

| Sefaria's category | Undated people | Passages naming them | Passages that name nobody dated today |
|---|---|---|---|
| talmudic-people, mishnaic-people, or both | 406 | ~3,000 | 986 |
| group-of-mishnaic/talmudic-people | 6 | ~1,560 | 614 |
| biblical figures, peoples, places | stays out | | |

**The surprise: these categories mean "people of the period", not "sages".** Alongside Rav Safra
and Choni, mishnaic-people and talmudic-people hold Herod, Titus, Hadrian, Cleopatra, King Shapur,
Bar Kokhba, Munbaz and Nikanor, and the women #581 is after: Yalta, Beruriah, Ema Shalom, Marta
the daughter of Boethus. Sefaria marks a person's sex on only 3 of the 406, so there is no field
that separates rabbis from the rest.

The groups are Beit Shammai (792 passages), Beit Hillel (697), Rabbi Ami and Rabbi Asi (50),
Shemaya and Avtalyon (13), the House of Avtinas (9, a family of incense makers) and the sons of
Betera (1).

## Approaches for who comes in

1. **Sefaria's two period categories, whole** (my pick). One rule, read from the data, no hand
   list. The cost: the Rabbis overlay will list some people who are not rabbis. That is the
   direction #581 wants anyway, and renaming the overlay or grouping its picks is #581's work.
2. **Those categories, minus non-rabbis picked out by title** (Rabbi, Rav, Rebbi, Mar, Abba…).
   Keeps "Rabbis" literally true, but the rule is wrong both ways: Ilfa, Bar Ulla and Rami b.
   Yechezkel are rabbis with no title, and the women would be dropped, which #581 then undoes.
3. **Everyone tagged except biblical figures.** Simplest filter, but it brings in "the Jewish
   people", "Israel" the place and Jesus, none of which are people of the Talmud's period in the
   sense meant.

## The design

- `sefaria-dating-facts.py` reads each mentioned topic's `is-a` categories into the facts.
- `dating.ts` keeps a tagged person when Sefaria gives them a generation, as now, or when they are
  undated and in mishnaic-people or talmudic-people (and the two group categories, if Danyel says
  yes). Biblical figures stay out even where they are also in a period category.
- **Undated is an era of its own.** An undated person never dates a passage that names anyone
  dated: that passage keeps its colour from the dated names, exactly as today. A passage that names
  *only* undated people gets the Undated colour in Dating, where today it is dim. "Dim" keeps its
  meaning: names nobody we keep.
- The Undated colour is a neutral that does not read as the existing washed-out gray, which means
  "the name could be several rabbis". It gets its own row in the Dating key. Undated names are
  marked in that colour in the Hebrew text, and listed when a passage is pinned as
  "Rav Safra · רב ספרא (Undated)".
- In Rabbis, undated people are pickable and findable like anyone. The data already allows a rabbi
  whose generation is `undated` (three candidates of shared names have it today). If the groups
  come in, Beit Shammai and Beit Hillel are among the 28 most-named, so the quick picks get an
  "Undated" group after the Amoraim; without that, the quick-picks code would fail on a generation
  it has no era for.
- A shared name whose candidates are all undated is kept the same way, as undated and uncertain.

## Left to the builder

- How the data file marks an undated passage or person (for example a null generation place, or an
  Undated entry in `generations` without years). Whichever keeps the reading code simplest.
- The exact Undated colour, judged at the moire zooms the project checks.

## Not in this change

- Dates for any of these people: that is #468's hand file. Beit Shammai and Beit Hillel would
  naturally be early Tannaim, Shemaya and Avtalyon a pair of the Zugot.
- Telling rabbis from others, a "Women" quick pick, or renaming the overlay: #581.

## Questions for Danyel

1. Bring the groups in too (Beit Shammai, Beit Hillel, Rabbi Ami and Rabbi Asi…)? My pick: yes,
   as undated, so Shammai and Hillel's houses can be picked against each other now and dated by
   #468 later. I will screenshot them in the implementation PR.
2. Take the two period categories whole, non-rabbis included (approach 1)? My pick: yes.
3. A passage naming only undated people: Undated colour, or keep it dim? My pick: Undated colour.
