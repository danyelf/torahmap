#!/usr/bin/env python3
"""
Tests for how citations are turned into verses.

Run with:  uv run --no-project --with pytest python -m pytest scripts/overlays/commentary/test_process_sefaria_links.py

The interesting cases are all about ranges. A citation can name one verse
("Genesis 1:2"), a short passage ("Deuteronomy 6:4-9"), or an entire weekly
portion ("Genesis 1:1-6:8"). The first two are claims about specific verses.
The third is a catalog entry, and crediting it to any single verse invents a
concentration of commentary that is not there.
"""

import pytest

import process_sefaria_links
from process_sefaria_links import (
    MAX_RANGE_VERSES,
    citations,
    corrections_applied,
    commentator_of,
    index_title,
    link_bucket,
    parse_verse_refs,
    process_file,
    resolve_shelf,
)


def test_single_verse():
    assert parse_verse_refs("Genesis 1:2") == [("Genesis", 1, 2)]


def test_book_with_spaces_in_its_name():
    assert parse_verse_refs("Song of Songs 2:3") == [("Song of Songs", 2, 3)]


def test_book_with_numeral_prefix():
    assert parse_verse_refs("II Samuel 12:7") == [("II Samuel", 12, 7)]


def test_short_range_covers_every_verse_in_it():
    assert parse_verse_refs("Genesis 19:20-21") == [
        ("Genesis", 19, 20),
        ("Genesis", 19, 21),
    ]


def test_the_shema_paragraph_credits_all_six_verses():
    # Deuteronomy 6:4-9 is a passage people genuinely comment on as a unit.
    assert parse_verse_refs("Deuteronomy 6:4-9") == [
        ("Deuteronomy", 6, v) for v in range(4, 10)
    ]


def test_range_crossing_a_chapter_boundary():
    # Genesis 1 has 31 verses, so 1:30-2:2 is five verses: 1:30, 1:31, 2:1-2:3.
    assert parse_verse_refs("Genesis 1:30-2:3") == [
        ("Genesis", 1, 30),
        ("Genesis", 1, 31),
        ("Genesis", 2, 1),
        ("Genesis", 2, 2),
        ("Genesis", 2, 3),
    ]


def test_range_at_the_length_limit_is_kept():
    assert len(parse_verse_refs("Psalms 119:1-10")) == MAX_RANGE_VERSES


def test_range_one_verse_past_the_limit_is_dropped():
    assert parse_verse_refs("Psalms 119:1-11") == []


def test_whole_chapter_range_is_dropped():
    # "All of Psalm 76" is not a claim about any particular verse.
    assert parse_verse_refs("Psalms 76:1-13") == []


def test_weekly_portion_range_is_dropped():
    # Bereshit. Crediting this to Genesis 1:1 is what inflated it.
    assert parse_verse_refs("Genesis 1:1-6:8") == []


def test_reeh_does_not_land_on_its_opening_verse():
    # The regression this whole change exists for: Deuteronomy 11:26 was the
    # brightest verse on the map purely because the portion Re'eh starts there.
    assert parse_verse_refs("Deuteronomy 11:26-16:17") == []


def test_non_tanakh_citation():
    assert parse_verse_refs("Rashi on Genesis 1:1:1") == []


def test_citation_that_is_not_a_reference_at_all():
    assert parse_verse_refs("A Dictionary of the Talmud, Abbreviations 140") == []


def test_book_name_alone_without_a_verse():
    assert parse_verse_refs("Genesis") == []


@pytest.mark.parametrize(
    "citation",
    [
        "Exodus 1:1-6:1",
        "Numbers 1:1-4:20",
        "Leviticus 1:1-5:26",
        "Exodus 25:1-27:19",
    ],
)
def test_portion_sized_ranges_are_all_dropped(citation):
    assert parse_verse_refs(citation) == []


def test_range_running_past_the_end_of_a_chapter_is_clamped():
    # Genesis 1 has 31 verses. A citation claiming 1:29-1:40 is malformed;
    # take the verses that exist rather than inventing 32 through 40.
    assert parse_verse_refs("Genesis 1:29-40") == [
        ("Genesis", 1, 29),
        ("Genesis", 1, 30),
        ("Genesis", 1, 31),
    ]


def test_backwards_range_is_rejected():
    assert parse_verse_refs("Genesis 5:10-5:2") == []


def test_unknown_chapter_is_rejected():
    # Genesis has 50 chapters.
    assert parse_verse_refs("Genesis 99:1-99:3") == []


# Finding the shelf a work really sits on.
#
# The links export labels each side of a link with a shelf, but it gives the
# shelf the text is *filed under*, which for a commentary is the shelf of the
# thing it comments on. Rashi comes back as Tanakh, Ben Yehoyada as Talmud,
# Derekh Chayyim as Mishnah. Sefaria's index says "Commentary" for all three,
# and that is the answer we want.

INDEX = {
    "Rashi on Genesis": "Commentary",
    "Ben Yehoyada on Sanhedrin": "Commentary",
    "Derekh Chayyim": "Commentary",
    "Onkelos Genesis": "Targum",
    "Yalkut Shimoni on Torah": "Midrash",
    "Midrash Lekach Tov": "Midrash",
    "Esther Rabbah": "Midrash",
    "Mishnah Chagigah": "Mishnah",
    "Sanhedrin": "Talmud",
    "BDB": "Reference",
    "Genesis": "Tanakh",
    "Esther": "Tanakh",
    "David Zvi Hoffmann on Exodus": "Tanakh",
    "Steinsaltz Introductions to Tanakh": "Tanakh",
}


def test_a_work_the_index_names_directly():
    assert resolve_shelf("Rashi on Genesis", "Tanakh", INDEX) == "Commentary"


def test_a_section_inside_a_book_resolves_to_the_book():
    # The export names a node ("Midrash Lekach Tov, Genesis"); the index names
    # the book. Strip section names until something matches.
    assert resolve_shelf("Midrash Lekach Tov, Genesis", "Midrash", INDEX) == "Midrash"


def test_a_section_several_levels_down():
    assert resolve_shelf(
        "Midrash Lekach Tov, Genesis, Bereshit", "Midrash", INDEX
    ) == "Midrash"


def test_a_work_the_index_does_not_know_keeps_the_export_s_shelf():
    # Four index entries carry no category of their own, and new texts appear
    # between exports. Falling back beats guessing.
    assert resolve_shelf("Some Work Published Yesterday", "Musar", INDEX) == "Musar"


def test_a_book_of_the_tanakh_stays_on_the_tanakh_shelf():
    assert resolve_shelf("Genesis", "Tanakh", INDEX) == "Tanakh"


@pytest.mark.parametrize(
    "work",
    [
        "David Zvi Hoffmann on Exodus",
        "Steinsaltz Introductions to Tanakh, Psalms, Section Preface",
    ],
)
def test_a_commentary_sefaria_filed_under_tanakh_without_marking_it(work):
    # Sefaria keeps the thirty-nine books and a handful of modern commentaries
    # on one shelf, and marks only some of the commentaries as such. A work on
    # that shelf whose title is not simply a book's name is one of them.
    assert resolve_shelf(work, "Tanakh", INDEX) == "Commentary"


def test_a_book_name_is_only_a_book_when_it_is_the_whole_title():
    # Esther Rabbah is a midrash on Esther. Titles beginning with the name of a
    # book are not the book — the others are Ruth Rabbah and the commentator
    # Ezra ben Solomon, who is not the book of Ezra.
    assert resolve_shelf("Esther Rabbah", "Midrash", INDEX) == "Midrash"


# Which category a link counts toward.
#
# Two questions, two different sources. Whether a work is a commentary at all
# comes from the index, above. Whether *this particular link* is a comment on
# *this verse*, rather than a passing citation of it, comes from the export's
# connection type — the same column Sefaria's own site reads to separate its
# Commentary and Quoting Commentary sections.


def test_rashi_on_the_verse_he_is_writing_about():
    assert link_bucket("Commentary", "commentary") == "Commentary"


def test_a_commentary_citing_a_verse_it_is_not_written_on():
    # Abarbanel, writing about Amos, reaches for Genesis 49:28. That says
    # something about Genesis 49:28, but it is not commentary on it.
    assert link_bucket("Commentary", "") == "Quoting Commentary"


@pytest.mark.parametrize("connection", ["parshanut", "quotation", "quotation_auto"])
def test_every_other_connection_type_is_quoting_commentary(connection):
    assert link_bucket("Commentary", connection) == "Quoting Commentary"


def test_the_talmud_itself_is_talmud():
    assert link_bucket("Talmud", "") == "Talmud"


def test_the_mishnah_itself_is_mishnah():
    assert link_bucket("Mishnah", "") == "Mishnah"


def test_translations_are_not_counted():
    # Almost every verse has one and the Torah has three, so counting them
    # draws a picture of which books were translated, not of the verses.
    assert link_bucket("Targum", "targum") is None


def test_dictionary_entries_are_not_counted():
    assert link_bucket("Reference", "reference") is None


def test_verse_to_verse_cross_reference_is_not_counted():
    # Reaching the Tanakh shelf means the work is one of the thirty-nine books,
    # because resolve_shelf() has already moved everything else off it.
    assert link_bucket("Tanakh", "related") is None


@pytest.mark.parametrize(
    "shelf", ["Mishnah", "Liturgy", "Tosefta", "Second Temple", "Responsa"]
)
def test_corpora_that_used_to_land_in_other_are_named(shelf):
    assert link_bucket(shelf, "") == shelf


def test_a_shelf_we_have_never_seen_lands_in_other():
    # A later export can introduce a shelf we do not know about. It should show
    # up somewhere someone can notice, not vanish.
    assert link_bucket("A New Shelf", "") == "Other"


# The two together, on the cases that motivated the design.


@pytest.mark.parametrize(
    "work, export_shelf, connection, expected",
    [
        # Rashi is filed under Tanakh and writes on the verse.
        ("Rashi on Genesis", "Tanakh", "commentary", "Commentary"),
        # Ben Yehoyada is filed under Talmud and is citing the verse, not
        # commenting on it, so the shelf it is filed under does not decide.
        ("Ben Yehoyada on Sanhedrin", "Talmud", "", "Quoting Commentary"),
        # Derekh Chayyim is the Maharal on Pirkei Avot, filed under Mishnah.
        ("Derekh Chayyim", "Mishnah", "", "Quoting Commentary"),
        # The Mishnah itself stays the Mishnah.
        ("Mishnah Chagigah", "Mishnah", "", "Mishnah"),
        # A range too long to credit to any verse is still one verse pointing
        # at another, and is dropped as the cross-reference it is.
        ("Exodus", "Tanakh", "", None),
        # As is a citation naming a whole chapter.
        ("Psalms", "Tanakh", "related", None),
        # But Esther Rabbah is a midrash, not the book of Esther.
        ("Esther Rabbah", "Midrash", "", "Midrash"),
    ],
)
def test_the_cases_this_scheme_exists_for(work, export_shelf, connection, expected):
    shelf = resolve_shelf(work, export_shelf, INDEX)
    assert link_bucket(shelf, connection) == expected


# Links the export lists to notes that Sefaria's site does not have.


def counts_with_correction(tmp_path, monkeypatch, rows: list[tuple[str, str]]):
    """Counts for (work, verse) rows, one link each, where the site has 2 of Piled Up's notes on 33:1."""
    monkeypatch.setattr(process_sefaria_links, "shelves", lambda: {})
    monkeypatch.setattr(process_sefaria_links, "seen_link_pairs", set())
    monkeypatch.setattr(
        process_sefaria_links, "REAL_NOTE_COUNTS", {("Piled Up", ("Numbers", 33, 1)): 2}
    )
    process_sefaria_links.corrected_links_seen.clear()
    csv_file = tmp_path / "links0.csv"
    csv_file.write_text(
        "Citation 1,Citation 2,Conection Type,Text 1,Text 2,Category 1,Category 2\n"
        + "".join(
            f"{work} {verse}:{n},{verse},commentary,{work},Numbers,Commentary,Tanakh\n"
            for n, (work, verse) in enumerate(rows)
        )
    )
    return process_file(csv_file)[0]["Numbers"][33]


def test_a_corrected_place_counts_only_the_notes_it_really_has(tmp_path, monkeypatch):
    counts = counts_with_correction(tmp_path, monkeypatch, [("Piled Up", "Numbers 33:1")] * 12)
    assert counts[1] == {"Commentary": 2}
    assert corrections_applied() == [("Piled Up", ("Numbers", 33, 1), 12, 2)]


def test_a_correction_leaves_other_works_and_other_verses_alone(tmp_path, monkeypatch):
    counts = counts_with_correction(
        tmp_path,
        monkeypatch,
        [("Piled Up", "Numbers 33:1")] * 5
        + [("Someone Else", "Numbers 33:1")] * 4
        + [("Piled Up", "Numbers 33:2")] * 3,
    )
    assert counts[1] == {"Commentary": 6}
    assert counts[2] == {"Commentary": 3}


def test_a_correction_that_matches_nothing_reports_no_links(tmp_path, monkeypatch):
    counts = counts_with_correction(tmp_path, monkeypatch, [("Renamed", "Numbers 33:1")] * 12)
    assert counts[1] == {"Commentary": 12}
    assert corrections_applied() == [("Piled Up", ("Numbers", 33, 1), 0, 2)]


# Who comments on or cites a verse, for the commentators offered one at a time.


@pytest.mark.parametrize(
    "work, export_shelf, connection, verse_book, expected",
    [
        ("Rashi on Genesis", "Tanakh", "commentary", "Genesis", ("Rashi", True)),
        ("Abarbanel on Torah, Exodus", "Tanakh", "commentary", "Exodus", ("Abarbanel", True)),
        ("Ibn Ezra on Isaiah, Prelude", "Tanakh", "commentary", "Isaiah", ("Ibn Ezra", True)),
        ("Ibn Ezra HaKatzar on Exodus", "Tanakh", "commentary", "Exodus", ("Ibn Ezra", True)),
        # Citing a verse while writing on another.
        ("Ramban on Genesis", "Tanakh", "quotation", "Genesis", ("Ramban", False)),
        ("Ibn Ezra on Genesis", "Tanakh", "", "I Kings", ("Ibn Ezra", False)),
        # Typed as commentary, but from his commentary on another book.
        ("Ibn Ezra on Psalms", "Tanakh", "commentary", "I Kings", ("Ibn Ezra", False)),
        # A commentary on something other than a book of the Tanakh.
        ("Rashi on Sanhedrin", "Talmud", "commentary", "Genesis", None),
        ("Abarbanel on Guide for the Perplexed, Part 1", "Jewish Thought", "commentary",
         "Genesis", None),
        # Someone else writing on Rashi.
        ("Siftei Chakhamim, Genesis", "Tanakh", "commentary", "Genesis", None),
    ],
)
def test_commentator_of(work, export_shelf, connection, verse_book, expected):
    assert commentator_of(work, export_shelf, connection, verse_book) == expected


# Which of a commentator's texts a verse's Sefaria link opens to.


def test_a_section_is_named_by_the_work_it_is_in():
    index = {"Abarbanel on Torah": "Commentary"}
    assert index_title("Abarbanel on Torah, Deuteronomy", index) == "Abarbanel on Torah"


def test_a_work_the_index_does_not_know_has_no_title():
    assert index_title("Not In The Index, Genesis", {}) is None


def test_the_text_with_the_most_citing_comments_is_chosen():
    comments = {
        "Ramban on Deuteronomy 1:1:1": ("Ramban on Deuteronomy", 4),
        "Ramban on Exodus 1:1:1": ("Ramban on Exodus", 1),
        "Ramban on Exodus 2:2:1": ("Ramban on Exodus", 1),
    }
    assert citations(comments)["text"] == "Ramban on Exodus"


def test_a_tie_goes_to_the_text_on_the_earlier_book():
    comments = {
        "Ramban on Deuteronomy 1:1:1": ("Ramban on Deuteronomy", 4),
        "Ramban on Exodus 1:1:1": ("Ramban on Exodus", 1),
    }
    assert citations(comments)["text"] == "Ramban on Exodus"


def citations_of(tmp_path, monkeypatch, rows: list[tuple[str, str, str]]):
    """What process_file finds commentators citing, for (citing passage, connection, verse) rows."""
    monkeypatch.setattr(
        process_sefaria_links,
        "shelves",
        lambda: {"Abarbanel on Torah": "Commentary", "Abarbanel on Amos": "Commentary"},
    )
    monkeypatch.setattr(process_sefaria_links, "seen_link_pairs", set())
    csv_file = tmp_path / "links0.csv"
    csv_file.write_text(
        "Citation 1,Citation 2,Conection Type,Text 1,Text 2,Category 1,Category 2\n"
        + "".join(
            f'"{passage}",{verse},{connection},"{passage.rsplit(" ", 1)[0]}",'
            f"{verse.rsplit(' ', 1)[0]},Tanakh,Tanakh\n"
            for passage, connection, verse in rows
        )
    )
    return process_file(csv_file)[2]


def test_citations_keep_each_comment_and_name_the_whole_work(tmp_path, monkeypatch):
    cited = citations_of(
        tmp_path,
        monkeypatch,
        [
            ("Abarbanel on Torah, Deuteronomy 2:2:2", "", "Numbers 20:18"),
            ("Abarbanel on Torah, Deuteronomy 2:2:3", "", "Numbers 20:18"),
            ("Abarbanel on Amos 1:11:1", "", "Numbers 20:18"),
        ],
    )
    assert citations(cited["Numbers"][20][18]["Abarbanel"]) == {
        "text": "Abarbanel on Torah",
        "from": [
            "Abarbanel on Amos 1:11:1",
            "Abarbanel on Torah, Deuteronomy 2:2:2",
            "Abarbanel on Torah, Deuteronomy 2:2:3",
        ],
    }


def test_sections_of_one_work_count_together(tmp_path, monkeypatch):
    cited = citations_of(
        tmp_path,
        monkeypatch,
        [
            ("Abarbanel on Torah, Exodus 1:1:1", "", "Numbers 20:18"),
            ("Abarbanel on Torah, Exodus 1:1:2", "", "Numbers 20:18"),
            ("Abarbanel on Torah, Deuteronomy 2:2:1", "", "Numbers 20:18"),
            ("Abarbanel on Torah, Deuteronomy 2:2:2", "", "Numbers 20:18"),
            ("Abarbanel on Amos 1:11:1", "", "Numbers 20:18"),
            ("Abarbanel on Amos 1:11:2", "", "Numbers 20:18"),
            ("Abarbanel on Amos 1:11:3", "", "Numbers 20:18"),
        ],
    )
    assert citations(cited["Numbers"][20][18]["Abarbanel"])["text"] == "Abarbanel on Torah"


def test_a_comment_on_the_verse_is_not_a_citation(tmp_path, monkeypatch):
    cited = citations_of(
        tmp_path,
        monkeypatch,
        [("Abarbanel on Torah, Numbers 20:18:1", "commentary", "Numbers 20:18")],
    )
    assert "Abarbanel" not in cited["Numbers"][20][18]


def test_a_comment_citing_a_verse_twice_is_one_citation(tmp_path, monkeypatch):
    cited = citations_of(
        tmp_path,
        monkeypatch,
        [
            ("Abarbanel on Amos 1:11:1", "", "Numbers 20:18"),
            ("Abarbanel on Amos 1:11:1", "", "Numbers 20:18-19"),
        ],
    )
    assert citations(cited["Numbers"][20][18]["Abarbanel"])["from"] == ["Abarbanel on Amos 1:11:1"]
