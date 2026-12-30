"""Tests for the liturgy data script.

Run with:  uvx pytest scripts/liturgy/test_build.py
"""

import csv
import importlib.util
import io
import os

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))


def _load_build():
    spec = importlib.util.spec_from_file_location("build", os.path.join(HERE, "build.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


build = _load_build()

READING_RUBRIC = 'After the reading, the oleh says:'


def pieces(*hebrew):
    """Hand-made (Hebrew, English, ref, when) pieces, the English left empty and none marked."""
    return [(he, '', f'Book, Section {n + 1}', None) for n, he in enumerate(hebrew)]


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
    header = [('<b>קַדִּישׁ יָתוֹם</b>', "MOURNER'S KADDISH", 'Book, Section 1', None)]
    [(name, said)] = build.prayers(header + pieces('אא בב גג.'), [])
    assert name == build.Name("Mourner's Kaddish", 'קדיש יתום')
    assert [s.text for s in said] == ['אא בב גג']


def service_file(*rows):
    """A hand-made service.csv, from (section, part, ref, english, when, text) rows."""
    out = io.StringIO()
    csv.writer(out).writerows([('section', 'part', 'ref', 'english', 'when', 'text'), *rows])
    return build.read_service(io.StringIO(out.getvalue()))


def section(name, he, *paragraphs):
    """A section's rows, from its (part, english, when, text) paragraphs."""
    title = (f'Siddur, {name}', '', '', name, '', he)
    return [title, *((title[0], part, n, *rest) for n, (part, *rest) in enumerate(paragraphs, 1))]


def said_on(service, sections, says=(), marks={}):
    """Each section of a day's one service, Maariv, with its sentences and when they are said."""
    of = build.Day('Siddur', [('maariv', "Ma'ariv", sections)], set(says), marks)
    [(_, _, built)] = build.day(service, of, [build.Sentence('כך כך', 'Kaddish', True)])
    return [(name, [(s.text, s.when) for _, said in ps for s in said]) for name, ps in built]


CLOSING_KADDISH = [
    ('<b>קַדִּישׁ שָׁלֵם</b>', 'FULL KADDISH', 'Book, Kaddish 1', None),
    ('יִתְגַּדַּל וְיִתְקַדַּשׁ.', '', 'Book, Kaddish 2', None),
    ('עֹשֶׂה הַשָּׁלוֹם בִּמְרוֹמָיו.', '', 'Book, Kaddish 3', None),
]
ALEINU = 'עָלֵֽינוּ לְשַׁבֵּֽחַ לַאֲדוֹן הַכֹּל.'


def names(section):
    """Each prayer's English name and how many sentences it has."""
    return [(name.en, len(said)) for name, said in build.prayers(section, [])]


def test_a_closing_prayer_is_named_only_after_a_kaddish():
    amida = pieces(ALEINU, 'אא בב גג.')
    assert names(amida) == [('', 2)]
    half = [('<b>חֲצִי קַדִּישׁ</b>', 'HALF KADDISH', 'Book, Half 1', None)]
    assert names(half + amida) == [('Half Kaddish', 2)]
    assert names(CLOSING_KADDISH + amida) == [('Full Kaddish', 2), ('Aleinu', 2)]


def test_the_mishna_of_the_sabbath_lamp_is_named():
    mishna = pieces('א בַּמֶּה מַדְלִיקִין וּבַמָּה אֵין מַדְלִיקִין.', 'ב אֵין מַדְלִיקִין.')
    assert names(CLOSING_KADDISH + mishna) == [('Full Kaddish', 2), ('Bameh Madlikin', 2)]


def test_a_kaddish_ends_at_its_last_line():
    assert names(CLOSING_KADDISH + pieces('אא בב גג.', 'דד הה וו.')) == [('Full Kaddish', 2), ('', 2)]


def test_a_psalm_said_responsively_leaves_the_prayer_around_it_its_name():
    header = [('<b>תְּפִלָּה</b>', 'PRAYER', 'Book, Prayer 1', None)]
    rubric = [('', 'The following psalm is said responsively:', 'Book, Prayer 2', None)]
    psalm = pieces('לְדָוִד מִזְמוֹר, לַיהוה הָאָֽרֶץ וּמְלוֹאָהּ.')
    after = pieces('אא בב גג.')
    assert names(header + rubric + psalm + after) == [('Psalm 24', 1), ('Prayer', 1)]
    assert names(header + psalm + after) == [('Prayer', 2)]


def test_both_apostrophes_give_one_name():
    assert build.title('MOURNER’S KADDISH') == build.title("MOURNER'S KADDISH") == "Mourner's Kaddish"


def test_a_part_of_a_section_can_have_its_own_name():
    service = service_file(*section('Evening', 'ערב', ('before the Amida', '', '', 'אא בב.'), ('after the Amida', '', '', 'גג דד.')))
    end = build.Name('End', 'סוף')
    assert said_on(service, [build.Section('Evening', build.BEFORE_AMIDA), build.Section('Evening', build.AFTER_AMIDA, end)]) == [
        (build.Name('Evening', 'ערב'), [('אא בב', None)]),
        (end, [('גג דד', None)]),
    ]


def test_a_day_leaves_out_what_is_said_only_on_other_days_and_the_rest_keep_their_refs():
    service = service_file(
        *section('Evening', 'ערב', ('', '', 'Purim', 'אא בב.'), ('', '', '', 'גג דד.'), ('', '', 'Shabbat', 'הה וו.'))
    )
    _, said = build.pieces(service, 'Siddur', build.Section('Evening'), {'Shabbat'}, {})
    assert [ref for _, _, ref, _ in said] == [f'{build.BOOKS["Siddur"]}, Evening {n}' for n in (2, 3)]


def test_a_piece_said_on_some_days_marks_its_sentences_and_no_others():
    service = service_file(
        *section(
            'Evening',
            'ערב',
            ('', '', '', 'אא בב. גג דד.'),
            ('', '', 'Monday', 'הה וו.'),
            ('', 'Mourner’s Kaddish (page 1)', 'Monday', ''),
            ('', '', 'always', 'זז חח.'),
        )
    )
    [(_, said)] = said_on(service, ['Evening'], marks={'Monday': 'on Monday'})
    assert said == [
        ('אא בב', None),
        ('גג דד', None),
        ('הה וו', 'on Monday'),
        ('כך כך', 'on Monday'),
        ('זז חח', None),
    ]


def test_any_one_of_the_occasions_is_enough_and_one_the_day_says_leaves_it_unmarked():
    service = service_file(*section('Evening', 'ערב', ('', '', 'Purim; Monday', 'אא בב.')))

    def said(says, marks):
        return said_on(service, ['Evening'], says, marks)[0][1]

    assert said([], {'Monday': 'on Monday'}) == [('אא בב', 'on Monday')]
    assert said(['Purim'], {'Monday': 'on Monday'}) == [('אא בב', None)]


def test_a_service_is_an_occasion_at_its_own_time():
    service = service_file(
        *section('Evening', 'ערב', ('', '', "Minha; Ma'ariv", 'אא בב.'), ('', '', 'Minha', 'גג דד.'))
    )
    assert said_on(service, ['Evening']) == [(build.Name('Evening', 'ערב'), [('אא בב', None)])]


def test_an_evening_service_under_its_own_name_is_maariv_too():
    service = service_file(*section('Evening', 'ערב', ('', '', "Ma'ariv", 'אא בב.'), ('', '', 'Minha', 'גג דד.')))
    of = build.Day('Siddur', [('friday-night', 'Friday night', ['Evening'])], set(), {})
    [(_, _, [(_, [(_, said)])])] = build.day(service, of, [])
    assert [s.text for s in said] == ['אא בב']


def test_an_occasion_a_section_or_a_part_that_is_not_there_is_refused():
    with pytest.raises(SystemExit, match='Purrim'):
        service_file(*section('Evening', 'ערב', ('', '', 'Purim; Purrim', 'אא בב.')))
    service = service_file(*section('Evening', 'ערב', ('before the Amida', '', '', 'אא בב.')))
    with pytest.raises(SystemExit, match='Morning'):
        said_on(service, ['Morning'])
    with pytest.raises(SystemExit, match='after the Amida'):
        said_on(service, [build.Section('Evening', build.AFTER_AMIDA)])


def test_a_row_that_would_go_missing_is_refused():
    title, first, second = section('Evening', 'ערב', ('before the Amida', '', '', 'אא בב.'), ('before the Amida', '', '', 'גג דד.'))
    for rows, problem in [
        ((title, first, (*second[:2], '', *second[3:])), 'no ref'),
        ((first, title), 'names the section'),
        ((title, first, (second[0], 'before the Amida ', *second[2:])), 'PARTS'),
        ((title, first, (second[0], '', *second[2:])), 'only some'),
        ((title, first, second[:5]), 'cells'),
        ((title, first, (*second, 'הה וו.')), 'cells'),
        ((title, first, first), 'count up'),
        ((title, second, first), 'count up'),
        ((title, first, (second[0], 'the Amida', *second[2:]), (*first[:2], 3, *first[3:])), 'back to'),
    ]:
        with pytest.raises(SystemExit, match=problem):
            service_file(*rows)


def test_the_shipped_file_builds():
    assert build.build_days().keys() == build.DAYS.keys()


def test_a_section_no_day_says_is_refused(monkeypatch):
    monkeypatch.setitem(build.DAYS, 'weekday', build.DAYS['weekday']._replace(services=[]))
    with pytest.raises(SystemExit, match='Tahanun'):
        build.build_days()


def test_a_day_that_names_an_unknown_occasion_is_refused(monkeypatch):
    monkeypatch.setitem(build.DAYS, 'weekday', build.DAYS['weekday']._replace(says={'Purrim'}))
    with pytest.raises(SystemExit, match='Purrim'):
        build.build_days()


def test_an_instruction_that_names_an_occasion_needs_a_when():
    def unsettled(*paragraphs):
        return len(build.unsettled(service_file(*section('Evening', 'ערב', *paragraphs))))

    instruction, text = 'On Ḥanukka add:', 'אא בב.'
    assert unsettled(('', instruction, '', text)) == 1
    assert unsettled(('', instruction, '', ''), ('', '', '', text)) == 1
    assert unsettled(('', instruction, 'Hanukka', text)) == 0
    assert unsettled(('', instruction, '', ''), ('', '', 'Hanukka', text)) == 0
    assert unsettled(('', instruction, 'always', ''), ('', '', '', text)) == 0
    assert unsettled(('', 'Stand:', '', text)) == 0


def test_stretches_in_a_row_under_one_name_are_one_section():
    evening = build.Name('Evening', 'ערב')
    service = service_file(
        *section('Evening', 'ערב', ('before the Amida', '', '', 'אא בב.'), ('after the Amida', '', '', 'גג דד.')),
        *section('Psalm', 'תהלים', ('', '', '', 'הה וו.')),
    )
    sections = [build.Section('Evening', build.BEFORE_AMIDA), build.Section('Psalm', name=evening), build.Section('Evening', build.AFTER_AMIDA)]
    assert said_on(service, sections) == [(evening, [('אא בב', None), ('הה וו', None), ('גג דד', None)])]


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
            ('אא בב גג.', '', 'Book, Shacharit 1', None),
            ('', READING_RUBRIC, 'Book, Shacharit 2', None),
            ('דד הה וו.', '', 'Book, Shacharit 3', None),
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


def test_sentences_counts_the_squares_that_say_each_on_each_day():
    texts = {'weekday': {'he': {'a.0': 'אא', 'a.1': 'בב', 'a.2': 'אא'}}, 'shabbat': {'he': {'a.0': 'בב', 'a.1': 'גג'}}}
    assert build.sentences_data(texts) == {
        'days': ['weekday', 'shabbat'],
        'sentences': [['אא', [2, 0]], ['בב', [1, 1]], ['גג', [0, 1]]],
    }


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
        day: any(build.TEFILLIN in sections for _, _, sections in of.services)
        for day, of in build.DAYS.items()
    }
    assert [day for day, said in says.items() if said] == ['weekday']


@pytest.fixture(scope='module')
def index():
    return build.tanakh_index()


def sources(text, index):
    return build.sources(text, build.quoted(text, index))


def refs(text, index):
    return [s['ref'] for s in sources(text, index)]


def test_sources_read_ketiv_and_vowel_letters(index):
    # Ps 145:16 with a vowel letter left out of פותח and added to כל.
    assert sources('פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכוֹל חַי רָצוֹן', index) == [
        {'ref': 'Psalms 145:16', 'part': 'psalms', 'words': [0, 7]}
    ]
    # Ps 6:4 prints the ketiv ואת before the qere ואתה; the siddur has only the qere.
    assert refs('וְנַפְשִׁי נִבְהֲלָה מְאֹד וְאַתָּה יהוה עַד מָתָי', index) == ['Psalms 6:4']
    # The end of Ps 117:2, where the Tanakh writes הללו־יה as two words.
    assert refs('וֶאֱמֶת יהוה לְעוֹלָם הַלְלוּיָהּ', index) == ['Psalms 117:2']
    blessing = 'ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו להניח תפילין'
    assert sources(blessing, index) == []


def test_a_quote_inside_a_longer_sentence_marks_only_its_words(index):
    sentence = 'וְעַל יְדֵי עֲבָדֶיךָ הַנְּבִיאִים כָּתוּב לֵאמֹר פֹּתֵחַ אֶת יָדֶךָ וּמַשְׂבִּיעַ לְכָל חַי רָצוֹן'
    assert sources(sentence, index)[0]['words'] == [6, 13]
    # Four words of Ps 51:12 in a sentence of nineteen; the siddur's לנו is the verse's לי.
    long = 'ובכן לב טהור ברא לנו אלהים ורוח נכון חדש בקרבנו ורשפי התעוררות לבנו באהבתך ובתורתך יתמידו ויתרבו בלי הפסק'
    assert sources(long, index) == [{'ref': 'Psalms 51:12', 'part': 'psalms', 'words': [5, 9]}]


def test_a_sentence_quoting_two_verses_has_both(index):
    sentence = 'העושה גדולות עד אין חקר ונפלאות עד אין מספר השם נפשנו בחיים ולא נתן למוט רגלנו'
    found = sources(sentence, index)
    assert [s['ref'] for s in found] == ['Job 9:10', 'Psalms 66:9']
    assert [s['words'] for s in found] == [[1, 9], [9, 16]]


def test_of_parallel_verses_only_the_first_is_a_source(index):
    assert len(sources('הודו ליהוה קראו בשמו הודיעו בעמים עלילותיו', index)) == 1


def quotes(*rows):
    out = io.StringIO()
    csv.writer(out).writerows([('words', 'verse', 'section'), *rows])
    return build.read_quotes(io.StringIO(out.getvalue()))


def named(text, index, by_hand):
    return [(' '.join([ref[0], ':'.join(ref[1:])]), len(words)) for ref, words, _ in build.quoted(text, index, by_hand)]


def said_near(index, *sentences, by_hand=()):
    """The verses each sentence quotes, from the (paragraph, text) of a service's one section."""
    said = [('Evening', build.Sentence(text, piece, False)) for piece, text in sentences]
    return [[f'{b} {ch}:{v}' for (b, ch, v), *_ in found] for found in build.quoted_in(said, index, by_hand)]


AND_HE_SPOKE = 'וידבר יהוה אל משה לאמר'
LAVER = 'ועשית כיור נחשת וכנו נחשת לרחצה'  # Exodus 30:18
COMMAND = 'צו את אהרן ואת בניו לאמר'  # Leviticus 6:2


def test_of_verses_with_the_same_words_the_one_near_what_is_said_is_quoted(index):
    assert said_near(index, ('1', AND_HE_SPOKE)) == [['Exodus 6:10']]
    assert said_near(index, ('1', AND_HE_SPOKE), ('2', LAVER))[0] == ['Exodus 30:17']
    filler = [('2', 'כך כך')] * build.NEAR
    assert said_near(index, ('1', AND_HE_SPOKE), *filler, ('3', LAVER))[0] == ['Exodus 6:10']


def test_a_verse_in_the_same_paragraph_settles_it_before_a_nearer_one(index):
    laver, spoke, command = said_near(index, ('1', LAVER), ('2', AND_HE_SPOKE), ('2', COMMAND))
    assert spoke == ['Leviticus 6:1']


def test_words_that_match_by_chance_quote_nothing(index):
    phrase = 'אתה הוא יהוה אלהינו'
    less = build.tanakh_index(quotes((phrase, '', '')))
    assert refs(phrase, index) == ['Jeremiah 14:22']
    assert refs(phrase, less) == []
    longer = 'הלא אתה הוא יהוה אלהינו ונקוה לך'
    assert refs(longer, less) == ['Jeremiah 14:22']


def test_words_named_by_hand_quote_their_verse_alone(index):
    by_hand = quotes(('לא ינום ולא יישן', 'Psalms 121:4', ''), ('נתן לשכוי בינה', 'Job 38:36', ''))
    assert named('ויהוה לא ינום ולא יישן', index, by_hand) == [('Psalms 121:4', 4)]
    assert named('אשר נתן לשכוי בינה', index, by_hand) == [('Job 38:36', 3)]
    # The whole verse is quoted, not only the words in the list.
    assert named('הנה לא ינום ולא יישן שומר ישראל', index, by_hand) == [('Psalms 121:4', 7)]


def test_a_verse_named_by_hand_leaves_another_the_words_around_it(index):
    by_hand = quotes(('שוכן עד מרום וקדוש שמו', 'Isaiah 57:15', ''))
    text = 'יושב על כסא רם ונשא שוכן עד מרום וקדוש שמו'
    assert named(text, index, by_hand) == [('Isaiah 57:15', 5), ('Isaiah 6:1', 5)]


def test_a_verse_named_by_hand_does_not_settle_its_neighbors(index):
    by_hand = quotes(('מנוחה לעמו ישראל', 'I Kings 8:56', ''))
    rest, heaven = said_near(index, ('1', 'המנחיל מנוחה לעמו ישראל'), ('1', 'בשמים ממעל ועל הארץ מתחת'), by_hand=by_hand)
    assert (rest, heaven) == (['I Kings 8:56'], ['Deuteronomy 4:39'])


def test_the_verse_quoted_in_most_words_is_first_also_when_another_is_named_by_hand(index):
    by_hand = quotes(('קורא מראש', 'Isaiah 41:4', ''))
    text = 'קורא מראש פותח את ידך ומשביע לכל חי רצון'
    assert named(text, index, by_hand) == [('Psalms 145:16', 7), ('Isaiah 41:4', 2)]


def test_words_with_a_section_quote_only_there(index):
    by_hand = quotes(('למנצח מזמור לדוד', 'Psalms 19:1', 'Morning'))
    [morning, evening] = build.quoted_in(
        [(name, build.Sentence('למנצח מזמור לדוד', '1', False)) for name in ('Morning', 'Evening')], index, by_hand
    )
    assert [ref for ref, *_ in morning] == [('Psalms', '19', '1')]
    assert evening == []


def test_a_quote_that_can_do_nothing_is_refused():
    for row, problem in [
        (('אא בב גג דד', 'Psalms 151:1', ''), 'Psalms 151:1'),
        (('אא בב גג דד', 'Psalms', ''), 'Psalms'),
        (('אא בב גג', '', ''), 'needs a verse'),
        (('אא בב גג דד', '', 'Evening'), 'needs a verse'),
    ]:
        with pytest.raises(SystemExit, match=problem):
            quotes(row)


def test_a_quote_no_sentence_of_its_section_says_is_found():
    built = {'weekday': [service('maariv', "Ma'ariv", ('Evening', pieces('אא בב גג.')))]}
    rows = [('בב גג', 'Psalms 1:1', ''), ('בב גג', 'Psalms 1:1', 'Evening'), ('בב אא', 'Psalms 1:1', ''), ('אא בב', 'Psalms 1:1', 'Morning')]
    assert build.unsaid(quotes(*rows), built) == ['בב אא', 'אא בב']
