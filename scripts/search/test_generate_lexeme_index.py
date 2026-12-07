#!/usr/bin/env python3
"""
Tests for the folding rules the lexeme index is built on.

Run with:  python3 -m pytest scripts/search/test_generate_lexeme_index.py

normalize() here and normalizeHebrewForSearch() in packages/hebrew/src/spelling.ts must fold
Hebrew identically. If they drift, the index keys and the lookups spell words
differently, so the lookup silently misses and meanings search finds nothing.
Both read folding-cases.json; the TypeScript half is in
apps/tanakh/test/unit/search-normalization.test.ts.
"""

import importlib.util
import json
import os

import pytest

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))


def _load_generator():
    """Import the generator by path, since its filename is hyphenated."""
    path = os.path.join(HERE, "generate-lexeme-index.py")
    spec = importlib.util.spec_from_file_location("generate_lexeme_index", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


generator = _load_generator()
normalize = generator.normalize

with open(os.path.join(HERE, "folding-cases.json"), encoding="utf-8") as handle:
    CASES = json.load(handle)


@pytest.mark.parametrize("case", CASES, ids=[case["rule"] for case in CASES])
def test_folding_case(case):
    assert normalize(case["in"]) == case["out"]


def test_verse_id_spells_a_verse_as_the_map_does():
    assert generator.verse_id("I Samuel", 1, 5) == "I.Samuel.1.5"


def test_none_is_safe():
    # Only Python can be handed None; BHSA returns it for an absent feature.
    assert normalize(None) == ""


def test_a_different_spelling_still_divides_alike():
    printed = ["ויפל", "גורלות"]
    morphemes = [("ו", "and", 0), ("יפל", "fall", 0), ("גורלות", "lot", 1)]
    assert generator.line_up(["ויפל", "גרלות"], printed, morphemes) == (True, None)


def test_equal_counts_that_join_and_split_do_not_divide_alike():
    shown = ["אבי", "עד", "כדרלעמר"]
    printed = ["אביעד", "כדר", "לעמר"]
    morphemes = [("אבי", "father", 0), ("עד", "eternity", 0), ("כדרלעמר", "Chedorlaomer", 1)]
    alike, lexemes = generator.line_up(shown, printed, morphemes)
    assert not alike
    assert lexemes == [["father"], ["eternity"], ["Chedorlaomer"]]


def test_the_page_splitting_one_printed_word_gives_each_part_its_own_word():
    # הללויה: one printed word of two morphemes, "praise" and "Yah".
    morphemes = [("הללו", "praise", 0), ("יה", "Yah", 0)]
    assert generator.line_up(["הללו", "יה"], ["הללויה"], morphemes) == (
        False,
        [["praise"], ["Yah"]],
    )


def test_the_page_joining_two_printed_words_names_each():
    # צורי שדי: two printed words of one name.
    morphemes = [("צורישדי", "Zurishaddai", 0)]
    assert generator.line_up(["צורישדי"], ["צורי", "שדי"], morphemes) == (
        False,
        [["Zurishaddai"]],
    )


def test_a_word_is_its_stem_not_its_prefix():
    printed = ["הסופר", "אמר", "גד"]
    morphemes = [("ה", "the", 0), ("סופר", "scribe", 0), ("אמר", "say", 1), ("גד", "Gad", 2)]
    assert generator.line_up(["הספר", "אמרגד"], printed, morphemes) == (
        False,
        [["scribe"], ["say", "Gad"]],
    )


def test_a_stray_letter_does_not_carry_a_word_into_its_neighbor():
    # Deuteronomy 22:27: הנער is read הנערה, and the reading's extra ה lines up
    # with the first letter of the next word unless it is ignored.
    shown = ["כי", "בשדה", "מצאה", "צעקה", "הנער", "המארשה", "ואינ", "מושיע", "לה"]
    printed = ["כי", "בשדה", "מצאה", "צעקה", "הנערה", "המארשה", "ואינ", "מושיע", "לה"]
    letters = ["כי", "ב", "", "שדה", "מצאה", "צעקה", "ה", "נערה", "ה", "מארשה", "ו", "אינ"]
    letters += ["מושיע", "לה"]
    words = [0, 1, 1, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 8]
    morphemes = [(text, text, word) for text, word in zip(letters, words)]
    assert generator.line_up(shown, printed, morphemes) == (True, None)


SAMPLE_INDEX = """<index xmlns="http://openscriptures.github.com/morphhb/namespace">
<part xml:lang="heb">
  <entry id="aaa"><w>שׁפט</w> <pos>V</pos> <def>judge</def></entry>
  <entry id="aab"><w>מִשְׁפָּט</w> <pos>N</pos> <def>judgement</def><etym type="sub">aaa</etym></entry>
  <entry id="aac"><w>רעשׁ</w></entry>
  <entry id="aad"><w>רָעַשׁ</w> <pos>V</pos> <def>quake</def><etym type="sub">aac</etym></entry>
  <entry id="aae"><w>רעשׁ</w></entry>
  <entry id="aaf"><w>רָעַשׁ</w> <pos>V</pos> <def>be abundant</def><etym type="sub">aae</etym></entry>
  <entry id="aag"><w>רָעַשׁ</w> <pos>V</pos> <def>quake, shake</def><etym type="sub">aac</etym></entry>
</part>
</index>"""


def _match():
    return generator.bdb_matcher(generator.parse_bdb_index(SAMPLE_INDEX))


def test_a_derived_noun_joins_its_verbs_family():
    match = _match()
    verb = match(generator.Word("heb", "שׁפט", "שׁפט", "verb", "judge"))
    noun = match(generator.Word("heb", "משׁפט", "מִשְׁפָּט", "subs", "justice"))
    assert verb == noun == "aaa"


def test_two_same_letter_verbs_stay_apart_by_gloss():
    match = _match()
    quake = match(generator.Word("heb", "רעשׁ", "רעשׁ", "verb", "quake"))
    abound = match(generator.Word("heb", "רעשׁ", "רעשׁ", "verb", "be abundant"))
    assert quake == "aac" and abound == "aae"


def test_a_word_bdb_cannot_tell_apart_is_unmatched():
    assert _match()(generator.Word("heb", "רעשׁ", "רעשׁ", "verb", "tremble")) is None


def test_a_word_with_no_bdb_entry_is_unmatched():
    assert _match()(generator.Word("heb", "גד", "גַּד", "nmpr", "Gad")) is None


def test_bdb_wins_and_an_unmatched_word_follows_its_bhsa_family():
    # BHSA joins fortune, the name Gad and an unmatched spelling of the name;
    # BDB files fortune and Gad apart.
    roots = generator.family_roots(
        languages=["heb", "heb", "heb", "heb"],
        bhsa_roots=["GD", "GD", "GD", "XYZ"],
        bdb_roots=["aaa", "bbb", None, None],
        frequencies=[5, 10, 1, 1],
    )
    assert roots == ["aaa", "bbb", "bbb", "XYZ"]
