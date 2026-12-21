"""Tests for the liturgy data script.

Run with:  uvx pytest scripts/liturgy/test_build.py
"""

import importlib.util
import os

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))


def _load_build():
    spec = importlib.util.spec_from_file_location("build", os.path.join(HERE, "build.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


build = _load_build()

READING_RUBRIC = '<i class="instruction">After the reading, the oleh says:</i>'


def pieces(*hebrew):
    """Hand-made (Hebrew, English, ref) pieces, the English left empty."""
    return [(he, '', f'Book, Section {n + 1}') for n, he in enumerate(hebrew)]


def row_starts(hebrew):
    """For each piece, which of its sentences start a row."""
    said = [s for _, ss in build.prayers(pieces(*hebrew), []) for s in ss]
    by_piece = {}
    for s in said:
        by_piece.setdefault(s.piece[0], []).append(s.row)
    return [by_piece[f'Book, Section {n + 1}'] for n in range(len(hebrew))]


def test_half_lines_are_squares():
    assert len(list(build.sentences('א ב ג / ד ה ו<br>ז ח ט / י כ ל'))) == 4


def test_a_lone_letter_starts_the_next_sentence():
    said = [s.text for _, ss in build.prayers(pieces('אא בב. וְ', 'חָנֵּנוּ גג.'), []) for s in ss]
    assert said == ['אא בב', 'וְחָנֵּנוּ גג']


def test_a_prayer_is_named_by_its_header_in_both_languages():
    header = [('<b>קַדִּישׁ יָתוֹם</b>', "<b>MOURNER'S KADDISH</b>", 'Book, Section 1')]
    [(name, said)] = build.prayers(header + pieces('אא בב גג.'), [])
    assert name == build.Name("Mourner's Kaddish", 'קדיש יתום')
    assert [s.text for s in said] == ['אא בב גג']


def test_a_section_is_named_by_its_schema_node():
    schema = {'nodes': [{'enTitle': 'Musaf', 'heTitle': 'מוסף', 'nodes': [
        {'enTitle': 'Viduy', 'heTitle': 'וידוי'},
    ]}]}
    assert build.heading(schema, ['Musaf', 'Viduy']) == 'וידוי'


def test_a_refrain_ends_its_row():
    refrain = 'חָטָֽאנוּ צוּרֵֽנוּ, סְלַח לָֽנוּ יוֹצְרֵֽנוּ.'
    said = [s for _, ss in build.prayers(pieces('אא בב גג.', 'דד הה וו.', refrain, 'זז חח טט.'), []) for s in ss]
    assert [s.refrain for s in said] == [False, False, True, False]
    assert said[3].row and not said[2].row


def test_an_opener_is_marked_at_its_last_line():
    said = [s for _, ss in build.prayers(pieces('לְיוֹשֵׁב תְּהִלּוֹת. לְרוֹכֵב עֲרָבוֹת. קָדוֹשׁ וּבָרוּךְ. אא בב.'), []) for s in ss]
    assert [s.opener for s in said] == [False, False, True, False]


def test_stretches_are_the_words_holding_a_quoted_word():
    text = 'כַּכָּתוּב בְּתוֹרָתֶֽךָ: צִוָּה יהוה לַעֲשֹׂת־זֶה'
    # Normal words: ככתוב בתורתך צוה יהוה לעשת זה; the last two share a written word.
    assert build.stretches(text, {2, 3, 4}) == [2, 5]
    assert build.stretches(text, {0, 5}) == [0, 1, 4, 5]


def test_row_starts():
    paragraph = 'אא בב גג. דד הה וו. זז חח טט. יי כך לל.'
    short = 'אא בב גג.'
    line = 'אא בב גג / דד הה וו'
    stanza = 'אא בב גג / דד הה וו<br>זז חח טט / יי כך לל'
    refrain = 'אא בב גג דד הה וו'
    prose = 'אא בב גג דד הה וו זז'
    assert row_starts([short, paragraph, short, short]) == [
        [False],
        [True, False, False, False],
        [True],
        [False],
    ]
    # Verse meets prose, both ways; a short refrain between lines of verse is verse.
    assert row_starts([short, line, refrain, line, prose]) == [
        [False],
        [True, False],
        [False],
        [False, False],
        [True],
    ]
    assert row_starts([line, line, stanza, stanza]) == [
        [True, False],
        [False, False],
        [True, False, False, False],
        [True, False, False, False],
    ]


def test_ids_count_within_a_service():
    maariv = build.prayers(pieces('אא בב גג. דד הה וו.'), [])
    shacharit = build.prayers(
        [
            ('אא בב גג.', '', 'Book, Shacharit 1'),
            ('', READING_RUBRIC, 'Book, Shacharit 2'),
            ('דד הה וו.', '', 'Book, Shacharit 3'),
        ],
        [],
        'shacharit',
    )
    services = [
        ('maariv', build.Name("Ma'ariv", 'מעריב'), [(build.Name('Evening', 'ערב'), maariv)]),
        ('shacharit', build.Name('Shacharit', 'שחרית'), [(build.Name('Morning', 'בוקר'), shacharit)]),
    ]
    structure, texts = build.day_data('weekday', services, [], {})
    ids = {
        service['slug']: [
            sq['id']
            for section in service['sections']
            for prayer in section['prayers']
            for sq in prayer['squares']
        ]
        for service in structure['services']
    }
    shacharit_ids = [f'shacharit.{n}' for n in range(2 + build.WIDTH * build.READING_ROWS['shacharit'])]
    assert ids == {'maariv': ['maariv.0', 'maariv.1'], 'shacharit': shacharit_ids}
    assert set(texts['he']) == {'maariv.0', 'maariv.1', shacharit_ids[0], shacharit_ids[-1]}


@pytest.fixture(scope='module')
def index():
    return build.tanakh_index()


def test_source_reads_ketiv_and_vowel_letters(index):
    # Ps 145:16 with a vowel letter left out of פותח and added to כל.
    assert build.source('פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכוֹל חַי רָצוֹן', index) == {
        'ref': 'Psalms 145:16',
        'part': 'psalms',
        'words': [0, 7],
    }
    # Ps 6:4 prints the ketiv ואת before the qere ואתה; the siddur has only the qere.
    assert build.source('וְנַפְשִׁי נִבְהֲלָה מְאֹד וְאַתָּה יהוה עַד מָתָי', index)['ref'] == 'Psalms 6:4'
    # The end of Ps 117:2, where the Tanakh writes הללו־יה as two words.
    assert build.source('וֶאֱמֶת יהוה לְעוֹלָם הַלְלוּיָהּ', index)['ref'] == 'Psalms 117:2'
    phrase, (book, chapter, verse) = next(iter(build.QUOTES.items()))
    assert build.source(phrase, index)['ref'] == f'{book} {chapter}:{verse}'
    blessing = 'ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו להניח תפילין'
    assert build.source(blessing, index) is None


def test_source_counts_the_words_after_a_lead_in(index):
    # Without the lead-in dropped, the verse covers too little of the sentence to count.
    sentence = 'וְעַל יְדֵי עֲבָדֶיךָ הַנְּבִיאִים כָּתוּב לֵאמֹר פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכָל חַי רָצוֹן'
    found = build.source(sentence, index)
    assert found['ref'] == 'Psalms 145:16'
    # Only the verse is marked: its seven words, after the lead-in's six.
    assert found['words'] == [6, 13]
