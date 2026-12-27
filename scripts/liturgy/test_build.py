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
        by_piece.setdefault(s.piece, []).append(s.row)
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


CLOSING_KADDISH = [
    ('<b>קַדִּישׁ שָׁלֵם</b>', '<b>FULL KADDISH</b>', 'Book, Kaddish 1'),
    ('יִתְגַּדַּל וְיִתְקַדַּשׁ.', '', 'Book, Kaddish 2'),
    ('עֹשֶׂה הַשָּׁלוֹם בִּמְרוֹמָיו.', '', 'Book, Kaddish 3'),
]
ALEINU = 'עָלֵֽינוּ לְשַׁבֵּֽחַ לַאֲדוֹן הַכֹּל.'


def names(section):
    """Each prayer's English name and how many sentences it has."""
    return [(name.en, len(said)) for name, said in build.prayers(section, [])]


def test_a_closing_prayer_is_named_only_after_a_kaddish():
    amida = pieces(ALEINU, 'אא בב גג.')
    assert names(amida) == [('', 2)]
    half = [('<b>חֲצִי קַדִּישׁ</b>', '<b>HALF KADDISH</b>', 'Book, Half 1')]
    assert names(half + amida) == [('Half Kaddish', 2)]
    assert names(CLOSING_KADDISH + amida) == [('Full Kaddish', 2), ('Aleinu', 2)]


def test_the_mishna_of_the_sabbath_lamp_is_named():
    mishna = pieces('א בַּמֶּה מַדְלִיקִין וּבַמָּה אֵין מַדְלִיקִין.', 'ב אֵין מַדְלִיקִין.')
    assert names(CLOSING_KADDISH + mishna) == [('Full Kaddish', 2), ('Bameh Madlikin', 2)]


def test_a_kaddish_ends_at_its_last_line():
    assert names(CLOSING_KADDISH + pieces('אא בב גג.', 'דד הה וו.')) == [('Full Kaddish', 2), ('', 2)]


def test_a_psalm_said_responsively_leaves_the_prayer_around_it_its_name():
    header = [('<b>תְּפִלָּה</b>', '<b>PRAYER</b>', 'Book, Prayer 1')]
    rubric = [('', '<i class="instruction">The following psalm is said responsively:</i>', 'Book, Prayer 2')]
    psalm = pieces('לְדָוִד מִזְמוֹר, לַיהוה הָאָֽרֶץ וּמְלוֹאָהּ.')
    after = pieces('אא בב גג.')
    assert names(header + rubric + psalm + after) == [('Psalm 24', 1), ('Prayer', 1)]
    assert names(header + psalm + after) == [('Prayer', 2)]


def test_both_apostrophes_give_one_name():
    assert build.title('MOURNER’S KADDISH') == build.title("MOURNER'S KADDISH") == "Mourner's Kaddish"


def test_a_part_of_a_section_can_have_its_own_name():
    schema = {'nodes': [{'enTitle': 'Evening', 'heTitle': 'ערב'}]}
    text = {'Evening': ['אא בב.', 'גג דד.']}
    end = build.Name('End', 'סוף')
    services = [('maariv', "Ma'ariv", [('Evening', 0, 1), ('Evening', 1, None, end)])]
    [(_, _, sections)] = build.day(text, {'Evening': ['', '']}, 'Book', schema, services, [])
    assert [(name, [s.text for _, said in ps for s in said]) for name, ps in sections] == [
        (build.Name('Evening', 'ערב'), ['אא בב']),
        (end, ['גג דד']),
    ]


def test_a_left_out_piece_is_gone_and_the_rest_keep_their_refs():
    text = {'Morning': ['אא בב.', 'גג דד.', 'הה וו.', 'זז חח.', 'טט יי.']}
    english = {'Morning': [''] * 5}

    def kept(*fields, **named):
        return [ref for _, _, ref in build.pairs(text, english, 'Book', build.Section('Morning', *fields, **named))]

    assert kept(out=[(1, 1), (3, 4)]) == ['Book, Morning 2', 'Book, Morning 5']
    assert kept(1, 4, out=[(3, 3)]) == ['Book, Morning 2', 'Book, Morning 4']


def test_an_instruction_followed_by_text_pairs_with_text():
    tuesday = '<i class="instruction">Tuesday:</i> Today is the third day of the week'
    kaddish = '<i class="instruction">Mourner’s Kaddish (page 1)</i>'
    # The English has an instruction the Hebrew lacks.
    english = [kaddish, tuesday, 'A psalm', kaddish]
    assert build.aligned(['היום יום שלישי.', 'מזמור.', ''], english) == [
        ('היום יום שלישי.', tuesday),
        ('מזמור.', 'A psalm'),
        ('', kaddish),
    ]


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


GROUP = build.Name('Group', 'קבוצה')


def said(piece, *rows):
    return [build.Sentence('אא', piece, row) for row in rows]


def test_a_group_is_one_prayer_with_a_row_for_each():
    before, after = ('Before', said('1', False)), ('After', said('5', False, True))
    prayers = [before, ('A', said('2', False, False)), ('B', said('3', True, True)), after]
    [(section, joined)] = build.collapse([('Section', prayers)], {'2': GROUP, '3': GROUP})
    assert section == 'Section'
    assert joined == [before, (GROUP, said('2', True, False) + said('3', True, False)), after]


def test_a_group_alone_in_its_sections_is_one_section():
    sections = [('First', [('A', said('1', False))]), ('Second', [('B', said('2', False))])]
    joined = [(GROUP, [(GROUP, said('1', True) + said('2', True))])]
    assert build.collapse(sections, {'1': GROUP, '2': GROUP}) == joined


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
    _, numbers = build.said_data({'weekday': services})
    structure, texts = build.day_data('weekday', services, numbers, {})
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


def service(slug, name, *sections):
    return (slug, build.Name(name, ''), [(build.Name(en, ''), build.prayers(ps, [])) for en, ps in sections])


def test_said_lists_the_first_square_in_each_section_that_says_a_sentence():
    twice, other, short = 'אא בב גג.', 'דד הה וו.', 'אא בב.'
    data, numbers = build.said_data(
        {
            'weekday': [service('maariv', "Ma'ariv", ('Evening', pieces(short, twice, twice)))],
            'shabbat': [
                service(
                    'minha',
                    'Minha',
                    ('Minha', pieces(other)),
                    ('Tashlikh', pieces(twice)),
                    ('Minha', pieces(twice)),
                )
            ],
        }
    )
    # The one section of a service, and one named as its service is, go by the service alone.
    assert data['sections'] == [
        {'day': 'weekday', 'service': "Ma'ariv"},
        {'day': 'shabbat', 'service': 'Minha'},
        {'day': 'shabbat', 'service': 'Minha', 'section': 'Tashlikh'},
    ]
    assert data['said'][numbers['אא בב גג']] == [[0, 'maariv.1'], [2, 'minha.1'], [1, 'minha.2']]
    assert data['said'][numbers['דד הה וו']] == [[1, 'minha.0']]
    assert 'אא בב' not in numbers


def test_a_verse_split_between_squares_is_quoted_once():
    halves = ['אא בב גג דד', 'הה וו זז חח']
    whole = ' '.join(halves)

    def quoted(*texts):
        squares = [
            {'id': str(i), 'sources': [{'ref': 'Psalms 1:1', 'words': [0, len(t.split())]}]} if t else {'id': str(i)}
            for i, t in enumerate(texts)
        ]
        he = {str(i): t for i, t in enumerate(texts)}
        prayers = [{'squares': squares}]
        return build.quotings({'services': [{'sections': [{'prayers': prayers}]}]}, he)['Psalms 1:1']

    def times(*texts):
        return quoted(*texts)[0]

    assert times(*halves) == 1
    assert times(*halves, *halves) == 2
    assert times(halves[0], halves[0], halves[1], halves[1]) == 2
    assert times(whole, whole) == 2
    assert times(whole, halves[1]) == 2
    assert times(halves[0], '', halves[1]) == 2
    assert quoted('', *halves, *halves) == [2, '1']


def test_verses_list_the_days_that_quote_them():
    data = build.verses_data({'weekday': {'Psalms 1:1': [2, 'minha.3']}, 'shabbat': {'Micah 1:1': [1, 'musaf.0']}})
    assert data == {
        'days': ['weekday', 'shabbat'],
        'quoted': {'Micah 1:1': [[1, 1, 'musaf.0']], 'Psalms 1:1': [[0, 2, 'minha.3']]},
    }


def test_tefillin_are_said_on_the_weekday_alone():
    says = {
        day: any(build.TEFILLIN in sections for _, _, sections in services)
        for day, (_, services) in build.DAYS.items()
    }
    assert [day for day, said in says.items() if said] == ['weekday']


@pytest.fixture(scope='module')
def index():
    return build.tanakh_index()

def refs(text, index):
    return [s['ref'] for s in build.sources(text, index)]


def test_sources_read_ketiv_and_vowel_letters(index):
    # Ps 145:16 with a vowel letter left out of פותח and added to כל.
    assert build.sources('פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכוֹל חַי רָצוֹן', index) == [
        {'ref': 'Psalms 145:16', 'part': 'psalms', 'words': [0, 7]}
    ]
    # Ps 6:4 prints the ketiv ואת before the qere ואתה; the siddur has only the qere.
    assert refs('וְנַפְשִׁי נִבְהֲלָה מְאֹד וְאַתָּה יהוה עַד מָתָי', index) == ['Psalms 6:4']
    # The end of Ps 117:2, where the Tanakh writes הללו־יה as two words.
    assert refs('וֶאֱמֶת יהוה לְעוֹלָם הַלְלוּיָהּ', index) == ['Psalms 117:2']
    phrase, (book, chapter, verse) = next(iter(build.QUOTES.items()))
    assert refs(phrase, index) == [f'{book} {chapter}:{verse}']
    blessing = 'ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו להניח תפילין'
    assert build.sources(blessing, index) == []


def test_a_quote_inside_a_longer_sentence_marks_only_its_words(index):
    sentence = 'וְעַל יְדֵי עֲבָדֶיךָ הַנְּבִיאִים כָּתוּב לֵאמֹר פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכָל חַי רָצוֹן'
    assert build.sources(sentence, index)[0]['words'] == [6, 13]
    # Four words of Ps 51:12 in a sentence of nineteen; the siddur's לנו is the verse's לי.
    long = 'ובכן לב טהור ברא לנו אלהים ורוח נכון חדש בקרבנו ורשפי התעוררות לבנו באהבתך ובתורתך יתמידו ויתרבו בלי הפסק'
    assert build.sources(long, index) == [{'ref': 'Psalms 51:12', 'part': 'psalms', 'words': [5, 9]}]


def test_a_sentence_quoting_two_verses_has_both(index):
    sentence = 'העושה גדולות עד אין חקר ונפלאות עד אין מספר השם נפשנו בחיים ולא נתן למוט רגלנו'
    found = build.sources(sentence, index)
    assert [s['ref'] for s in found] == ['Job 9:10', 'Psalms 66:9']
    assert [s['words'] for s in found] == [[1, 9], [9, 16]]


def test_of_parallel_verses_only_the_first_is_a_source(index):
    assert len(build.sources('הודו ליהוה קראו בשמו הודיעו בעמים עלילותיו', index)) == 1
