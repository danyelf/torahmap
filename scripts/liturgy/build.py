"""Write the liturgy map's data: each day of the Koren siddur, a square per sentence.

    python3 -I scripts/liturgy/build.py

Reads service.csv, the text of the siddur and its Rosh HaShana and Yom Kippur machzorim with when
each paragraph is said, and quotes.csv. Writes public/data/liturgy/<day>/structure.json and
texts.json, and said.json, verses.json and sentences.json for the five days together, and prints each
day's squares, words and how much of it quotes the Tanakh.

service.csv is edited by hand. A section's first row, with no ref, holds its English and Hebrew
names. Each row after it is a paragraph, as Koren prints them:

    section  the book and section, as Sefaria names them
    part     where a day says only some of a section: which part of it this is
    ref      the paragraph's number on sefaria.org
    english  a header's English name, or the instructions printed there
    when     the OCCASIONS it is said on, split by '; ', any one being enough; empty for every day
    text     the Hebrew, a header in <b>; a / between plain spaces divides a line of verse, and one
             between thin spaces, a choice of words

quotes.csv, also edited by hand, corrects the matching of sentences to verses by their words:

    words    some words of the service
    verse    the verse they quote; empty where they match one by chance
    section  the only section they quote it in, by its English name on the map; empty for all
"""

import csv
import json
import re
from collections import Counter, namedtuple
from functools import cache
from itertools import count, groupby, zip_longest
from pathlib import Path

# What a service, section or prayer is called, in English and Hebrew.
Name = namedtuple('Name', 'en he')
NO_NAME = Name('', '')
# A section a day says, by its path in the book; `part` for one part of it alone. `name` is for
# where Sefaria's is wrong for that part.
Section = namedtuple('Section', 'path part name', defaults=(None, None))
# `services` is [(service, its name, sections)], in the order said, evening first; a section is a
# path, or a Section. `says` and `marks` are the OCCASIONS the day takes in: what is said on one it
# says is on the map like the rest, and on one it marks, with those words for when. A service's name is
# an occasion too, for as long as it lasts, and EVENINGS are Ma'ariv. Anything said only on others is left out.
Day = namedtuple('Day', 'book services says marks')
# What Sefaria calls the end of a weekday's Shacharit; elsewhere it files these prayers under the
# section before them.
CONCLUSION = Name('Conclusion of the Service', 'סיום התפילה')

TEFILLIN = 'Weekdays/Tefillin'
# Koren prints the morning's opening once, under Weekdays.
SIDDUR_MORNING = [
    'Weekdays/' + s
    for s in [
        'On Waking',
        'Blessings Over the Torah',
        'Tallit',
        'Tefillin',
        'Preparation for Prayer',
        'Morning Blessings',
        'The Binding of Isaac',
        'Accepting the Sovereignty of Heaven',
        'Offerings',
        'The Interpretive Principles of Rabbi Yishmael',
        "The Rabbis' Kaddish",
    ]
]
# Tefillin are not worn on Shabbat or Yom Tov.
SHABBAT_MORNING = [s for s in SIDDUR_MORNING if s != TEFILLIN] + [
    'Shabbat/Shaharit for Shabbat and Yom Tov',
    'Shabbat/Pesukei DeZimra',
    'Shabbat/Nishmat',
    'Shabbat/Blessings of the Shema',
]
MACHZOR_MORNING = [
    'Shaharit/' + s
    for s in [
        'On Waking',
        'Blessings over the Torah',
        'Tallit',
        'Preparation for Prayer',
        'Daily Psalm',
        'Morning Blessings',
        'The Binding of Isaac',
        'Accepting the Sovereignty of Heaven',
        'Offerings',
        'The Interpretive Principles of Rabbi Yishmael',
        "The Rabbis' Kaddish",
        'A Psalm Before Verses of Praise',
        'Pesukei DeZimra',
        'Nishmat',
        'HaMelekh',
        'Blessings of the Shema',
        'The Amida',
    ]
]


# The parts service.csv splits a section into.
BEFORE_AMIDA = 'before the Amida'
AMIDA = 'the Amida'
AFTER_AMIDA = 'after the Amida'
DAILY_PSALM = 'the daily psalm'
AFTER_PSALM = 'after the daily psalm'
AVINU_MALKENU = 'Avinu Malkenu'
AFTER_AVINU_MALKENU = 'after Avinu Malkenu'
PARTS = {
    BEFORE_AMIDA,
    AMIDA,
    AFTER_AMIDA,
    DAILY_PSALM,
    AFTER_PSALM,
    AVINU_MALKENU,
    AFTER_AVINU_MALKENU,
}

# Every occasion service.csv may name. ALWAYS is for a paragraph under an instruction that names an
# occasion, when it is on the map all the same, as one that mixes days is.
ALWAYS = 'always'
SHABBAT = 'Shabbat'
# Not a Yom Tov that falls on Shabbat, nor, for some of what it labels, Shabbat Hol HaMo'ed.
ORDINARY_SHABBAT = 'ordinary Shabbat'
WEEKDAY_YOM_TOV = 'weekday Yom Tov'
MONDAY = 'Monday'
MONDAY_THURSDAY = 'Monday and Thursday'
PSALM_27_SEASON = "Psalm 27's season"
MAARIV = "Ma'ariv"
OCCASIONS = {
    ALWAYS,
    SHABBAT,
    ORDINARY_SHABBAT,
    WEEKDAY_YOM_TOV,
    MONDAY,
    MONDAY_THURSDAY,
    PSALM_27_SEASON,
    'Sunday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    "Motza'ei Shabbat",
    "Motza'ei Yom Tov",
    'Yom Tov',
    "Hol HaMo'ed",
    'Pesah',
    'Shavuot',
    'Sukkot',
    'Hoshana Raba',
    'Shemini Atzeret',
    'Ten Days',
    'Rosh Hodesh',
    'Hanukka',
    'Purim',
    'Shushan Purim',
    "Yom HaAtzma'ut",
    'Yom Yerushalayim',
    "Tisha B'Av",
    'fast days',
    'drought',
    'the rainy season',
    MAARIV,
    'Shacharit',
    'Musaf',
    'Minha',
}
# When a piece is said, in the words of its square's `when`.
ON_SHABBAT = 'on Shabbat'
NOT_ON_SHABBAT = 'not on Shabbat'
ON_MONDAY = 'on Monday'
ON_MONDAY_THURSDAY = 'on Mondays and Thursdays'
IN_PSALM_27_SEASON = 'from Elul through Shemini Atzeret'

# Each day is an ordinary one, and a Monday where it can be: what is said only on a holiday, a fast
# or Rosh Hodesh is left out, but Psalm 27, said for seven weeks, is kept. What differs by place or
# custom stays.
DAYS = {
    'weekday': Day(
        'Siddur',
        [
            ('maariv', "Ma'ariv", ["Weekdays/Ma'ariv for Weekdays"]),
            (
                'shacharit',
                'Shacharit',
                SIDDUR_MORNING
                + [
                    'Weekdays/' + s
                    for s in [
                        'A Psalm Before Verses of Praise',
                        'Pesukei DeZimra',
                        'Blessings of the Shema',
                        'The Amida',
                        'Viduy',
                        'Tahanun',
                        'Conclusion of the Service',
                        'The Daily Psalm',
                    ]
                ],
            ),
            ('minha', 'Minha', ['Weekdays/Minha for Weekdays']),
        ],
        says=set(),
        marks={
            MONDAY: ON_MONDAY,
            MONDAY_THURSDAY: ON_MONDAY_THURSDAY,
            PSALM_27_SEASON: IN_PSALM_27_SEASON,
        },
    ),
    'shabbat': Day(
        'Siddur',
        [
            (
                'friday-night',
                'Friday night',
                ['Shabbat/Kabbalat Shabbat', "Shabbat/Ma'ariv for Shabbat and Yom Tov"],
            ),
            (
                'shacharit',
                'Shacharit',
                SHABBAT_MORNING
                + [
                    'Shabbat/' + s
                    for s in [
                        'The Amida for Shabbat',
                        'Reading of the Torah',
                        'Prayer for the Welfare of the Government',
                        'Prayer for the State of Israel',
                        "Prayer for Israel's Defense Forces",
                    ]
                ],
            ),
            ('musaf', 'Musaf', ['Shabbat/Musaf for Shabbat']),
            ('minha', 'Minha', ['Shabbat/Minha for Shabbat and Yom Tov']),
            (
                'motzaei-shabbat',
                "Motza'ei Shabbat",
                ["Shabbat/Ma'ariv for Motza'ei Shabbat", 'Shabbat/Havdala at Home'],
            ),
        ],
        says={SHABBAT, ORDINARY_SHABBAT},
        marks={PSALM_27_SEASON: IN_PSALM_27_SEASON},
    ),
    # The first day of Sukkot, which may fall on Shabbat: the Shabbat services with the festival
    # Amida in place of Shabbat's (Koren's page jumps). Yom Tov's own Kiddush is not on the map.
    'yom-tov': Day(
        'Siddur',
        [
            (
                'maariv',
                "Ma'ariv",
                [
                    'Shabbat/Kabbalat Shabbat',
                    Section("Shabbat/Ma'ariv for Shabbat and Yom Tov", BEFORE_AMIDA),
                    'Festivals/Amida for Yom Tov',
                    Section("Shabbat/Ma'ariv for Shabbat and Yom Tov", AFTER_AMIDA),
                ],
            ),
            (
                'shacharit',
                'Shacharit',
                SHABBAT_MORNING
                + [
                    'Festivals/Amida for Yom Tov',
                    'Festivals/Blessing on Taking the Lulav',
                    'Festivals/Hallel',
                    'Shabbat/Reading of the Torah',
                    'Shabbat/Prayer for the Welfare of the Government',
                    'Shabbat/Prayer for the State of Israel',
                    "Shabbat/Prayer for Israel's Defense Forces",
                ],
            ),
            (
                'musaf',
                'Musaf',
                [
                    Section('Shabbat/Musaf for Shabbat', BEFORE_AMIDA),
                    'Festivals/Musaf for Festivals',
                    'Festivals/Birkat Kohanim',
                    'Festivals/Hoshanot',
                    "Festivals/Hoshanot for Shabbat Hol HaMo'ed",
                    Section('Shabbat/Musaf for Shabbat', AFTER_AMIDA, CONCLUSION),
                    # Shabbat's psalm, then Monday's.
                    Section('Shabbat/Musaf for Shabbat', DAILY_PSALM, CONCLUSION),
                    Section('Weekdays/The Daily Psalm', DAILY_PSALM, CONCLUSION),
                    Section('Shabbat/Musaf for Shabbat', AFTER_PSALM, CONCLUSION),
                ],
            ),
            (
                'minha',
                'Minha',
                [
                    Section('Shabbat/Minha for Shabbat and Yom Tov', BEFORE_AMIDA),
                    'Festivals/Amida for Yom Tov',
                    Section('Shabbat/Minha for Shabbat and Yom Tov', AFTER_AMIDA),
                ],
            ),
        ],
        says={'Yom Tov', 'Sukkot', PSALM_27_SEASON},
        marks={SHABBAT: ON_SHABBAT, WEEKDAY_YOM_TOV: NOT_ON_SHABBAT, MONDAY: NOT_ON_SHABBAT},
    ),
    # The first day.
    'rosh-hashanah': Day(
        'Rosh HaShana',
        [
            ('maariv', "Ma'ariv", ["Ma'ariv for Rosh HaShana"]),
            (
                'shacharit',
                'Shacharit',
                MACHZOR_MORNING
                + [
                    'First Day/' + s
                    for s in [
                        "Leader's Repetition for Shaharit",
                        'Avinu Malkenu',
                        'Reading of the Torah',
                        'The Blowing of the Shofar',
                    ]
                ],
            ),
            (
                'musaf',
                'Musaf',
                [
                    "First Day/Leader's Prayer",
                    'First Day/Musaf',
                    Section("First Day/Leader's Repetition for Musaf", AMIDA),
                    Section("First Day/Leader's Repetition for Musaf", AFTER_AMIDA, CONCLUSION),
                ],
            ),
            ('minha', 'Minha', ['Minha', 'Tashlikh']),
        ],
        says=set(),
        marks={MONDAY: ON_MONDAY},
    ),
    'yom-kippur': Day(
        'Yom Kippur',
        [
            ('kol-nidrei', 'Kol Nidrei', ['Yom Kippur Eve/Tefilla Zaka', 'Yom Kippur Eve/Kol Nidrei']),
            (
                'maariv',
                "Ma'ariv",
                [
                    'Yom Kippur Evening/' + s
                    for s in ["Ma'ariv for Yom Kippur", 'Selihot', 'Viduy']
                ]
                + [
                    Section('Yom Kippur Evening/Avinu Malkenu', AVINU_MALKENU),
                    Section('Yom Kippur Evening/Avinu Malkenu', AFTER_AVINU_MALKENU, CONCLUSION),
                ],
            ),
            (
                'shacharit',
                'Shacharit',
                MACHZOR_MORNING
                + [
                    'Shaharit/' + s
                    for s in [
                        "Leader's Repetition for Shaharit",
                        'Avinu Malkenu',
                        'Reading of the Torah',
                        'Yekum Purkan',
                        'Yizkor',
                    ]
                ],
            ),
            (
                'musaf',
                'Musaf',
                [
                    'Musaf/' + s
                    for s in [
                        "Leader's Prayer",
                        'The Amida',
                        "Leader's Repetition for Musaf",
                        'Seder HaAvoda',
                        'Eleh Ezkera',
                        'Viduy',
                        'Birkat Kohanim',
                    ]
                ],
            ),
            (
                'minha',
                'Minha',
                [
                    'Mincha/' + s
                    for s in [
                        'Reading of the Torah',
                        'The Amida',
                        "Leader's Repetition for Mincha",
                        'Avinu Malkenu',
                    ]
                ],
            ),
            (
                'neila',
                "Ne'ila",
                [
                    "Ne'ila/" + s
                    for s in [
                        'The Amida',
                        "Leader's Repetition for Ne'ila",
                        'Avinu Malkenu',
                        'Verses of Unity',
                    ]
                ],
            ),
            (
                'motzaei-yom-kippur',
                "Motza'ei Yom Kippur",
                ["Ma'ariv for Motza'ei Yom Kippur", 'Havdala'],
            ),
        ],
        says=set(),
        marks={MONDAY: ON_MONDAY},
    ),
}
# A row starts at a piece of at least PARAGRAPH sentences and at the one after it, where verse (a
# piyut's stanzas, whose half-lines are split by ' / ') meets prose, and at verse after a rubric:
# the machzorim give piyutim no headers. A piece of at most REFRAIN words after verse is the
# piyut's refrain, and counts as verse.
PARAGRAPH = 4
VERSE = ' / '
REFRAIN = 6
# Each book of service.csv, as Sefaria titles it.
BOOKS = {
    'Siddur': 'The Koren Shalem Siddur; Ashkenaz',
    'Rosh HaShana': 'The Koren Rosh HaShana Mahzor; Ashkenaz',
    'Yom Kippur': 'The Koren Yom Kippur Mahzor; Ashkenaz',
}
# A solid block of this many rows stands for the Torah reading, at the rubric that follows it.
# The machzorim print the reading and Haftara: those prayers are left out.
READING = re.compile(r'^After the reading, the oleh says')
READING_ROWS = {'shacharit': 2, 'minha': 1}
READING_TEXT = re.compile(r'^(TORAH READING|MAFTIR|HAFTARA)\b')
# The width of a prayer, in squares; PRAYER_WIDTH in apps/liturgy/src/layout.ts must match.
WIDTH = 12

# An instruction that says on what days something is said.
NAMES_OCCASION = re.compile(
    r"Shabbat|Yom Tov|Motza[’']ei|Ḥanukka|Purim|Rosh Ḥodesh|Ḥol HaMo[’']ed|Rosh HaShana|Yom Kippur"
    r"|Festival|Pesaḥ|Shavuot|Sukkot|Shemini Atzeret|Hoshana Raba|Elul|[Ff]ast|Tisha B[’']Av"
    r"|(Sun|Mon|Tues|Wednes|Thurs|Fri)days?\b|drought"
)
INSTRUCTION = re.compile(r'<i class="instruction">(.*?)</i>')
TAG = re.compile(r'<[^>]+>')
SENTENCE_END = re.compile(r'[\u05c3.:]')
MARKS = re.compile(r'[\u0591-\u05c7\u034f\u25b8\u25be\u25c2]')
# Koren's large letters are tagged inside the word.
INLINE = re.compile(r'</?(b|big|strong)>')
NOT_LETTER = re.compile(r'[^\u05d0-\u05ea ]+')
KADDISH_REFERENCE = re.compile(r"^Mourner[’']s Kaddish \(\s*(page \d+|(on )?previous page)\)$")
MOURNERS_KADDISH = Name("Mourner's Kaddish", 'קדיש יתום')

REPO = Path(__file__).parents[2]
TANAKH = REPO / 'public' / 'data'
SERVICE = Path(__file__).parent / 'service.csv'
# The prayers said only on occasion, in groups; edited by hand.
COLLAPSE = Path(__file__).parent / 'collapse.json'
OUT = TANAKH / 'liturgy'
QUOTES = Path(__file__).parent / 'quotes.csv'
# A sentence quotes a verse when it shares a run of RUN words with it.
RUN = 4
# How many sentences each way settle which of several verses with the same words a sentence quotes. 5 to
# 10 give the same data; 4 misses Psalms 145:3.
NEAR = 5

# The services' Hebrew names, by slug; their English names are in DAYS.
SERVICE_HE = {
    'maariv': 'מעריב',
    'shacharit': 'שחרית',
    'musaf': 'מוסף',
    'minha': 'מנחה',
    'friday-night': 'ליל שבת',
    'motzaei-shabbat': 'מוצאי שבת',
    'kol-nidrei': 'כל נדרי',
    'neila': 'נעילה',
    'motzaei-yom-kippur': 'מוצאי יום הכיפורים',
}

# The services that are Ma'ariv under a name of their own.
EVENINGS = {'friday-night', 'motzaei-shabbat', 'kol-nidrei', 'motzaei-yom-kippur'}

# The refrains of piyutim whose stanzas are each one sentence, picked by hand from what refrains.py
# lists: each ends a row of its piyut, set apart from the stanzas before it.
REFRAINS = {'חטאנו צורנו סלח לנו יוצרנו'}
# The words, a line or a few, that open each stanza of a piyut, picked by hand from the same list:
# a gap follows them on the stanza's row.
OPENERS = [
    ('אמרו לאלהים',),
    ('מעשה אלהינו',),
    ('ליושב תהלות', 'לרוכב ערבות', 'קדוש וברוך'),
    ('אשר אימתך',),
    ('ואבית תהלה',),
    ('מלך עליון',),
]
# Prayers Koren prints no header over, by their opening words: those that close a service, and
# Friday night's Mishna. Only after a full-length Kaddish, since the High Holidays' Musaf Amida says
# Aleinu too.
UNHEADED = {
    'עלינו לשבח': Name('Aleinu', 'עלינו'),
    'אין כאלהינו': Name('Ein Keloheinu', 'אין כאלהינו'),
    # Its first letter numbers the mishna.
    'א במה מדליקין': Name('Bameh Madlikin', 'במה מדליקין'),
    'לדוד יהוה אורי': Name('Psalm 27', 'תהלים כ״ז'),
    'אדון עולם': Name('Adon Olam', 'אדון עולם'),
    'יגדל אלהים': Name('Yigdal', 'יגדל'),
    'אשרי האיש': Name('Psalms 1–4', 'תהלים א׳–ד׳'),
    # The greetings after Rosh Hashanah's Yigdal.
    'לשנה טובה תכתב ותחתם': NO_NAME,
}
KADDISH_END = re.compile('עשה ה?שלום')
# The rubric over Psalm 24 on the High Holidays' evenings. Its opening words cannot name it: on
# other days it returns the Torah to the Ark, with more of that prayer after it.
PSALM_24_RUBRIC = re.compile('the following psalm is said responsively', re.I)
PSALM_24 = Name('Psalm 24', 'תהלים כ״ד')

# A row of service.csv under a section's first; `when` is its occasions.
Paragraph = namedtuple('Paragraph', 'part ref english when text')

# One square: its Hebrew sentence (None for the Torah reading), the Sefaria ref of the piece it is
# in, whether it starts a row, and when it is said, if only on some of the days.
Sentence = namedtuple('Sentence', 'text piece row refrain opener when', defaults=(False, False, None))


def normal(text):
    return ' '.join(NOT_LETTER.sub(' ', MARKS.sub('', text.replace('\u05be', ' '))).split())


def sentences(piece):
    """A piece's sentences; in verse, its half-lines, which end at ' / ' or a line break."""
    if VERSE in piece:
        piece = piece.replace('<br>', VERSE).replace(VERSE, '.')
    text = TAG.sub(' ', INSTRUCTION.sub(' ', INLINE.sub('', piece.replace('<br>', ' '))))
    for s in SENTENCE_END.split(text):
        if normal(s):
            yield ' '.join(s.split())


def is_header(he):
    return bool(re.fullmatch(r'\s*<b>[^<]*</b>\s*', he))


def unpointed(he):
    """Hebrew markup as plain letters, without its vowels and marks."""
    return ' '.join(MARKS.sub('', TAG.sub(' ', he)).split())


def title(name):
    return ' '.join(w.capitalize() for w in name.replace('’', "'").split())


def is_full_length_kaddish(name):
    return 'קדיש' in name.he and 'חצי' not in name.he


def prayers(pieces, kaddish, service=''):
    """A section's prayers under Koren's headers, from its (Hebrew, English, ref, when) pieces:
    [(Name, [Sentence])].

    Writes out the Mourner's Kaddish where the book only points to it.
    """
    out, reading, previous = [(NO_NAME, [])], False, 0
    was_verse, after_rubric, after_refrain = False, False, False
    # The name the next piece starts a prayer of, when it is known before the piece is read.
    next_name = None
    # A letter Koren prints apart from the rest of its word, as the ו before an insert.
    prefix = ''
    for he, en, ref, when in pieces:
        r = en if not normal(he) else ''
        kaddish_here = KADDISH_REFERENCE.match(r)
        if is_header(he):
            name = en or TAG.sub('', he)
            reading = bool(READING_TEXT.match(name))
            if not reading:
                out.append((Name(title(name), unpointed(he)), []))
                next_name = None
        elif reading:
            continue
        elif kaddish_here:
            out += [(MOURNERS_KADDISH, [s._replace(when=when) for s in kaddish]), (NO_NAME, [])]
        elif READING.match(r) and service in READING_ROWS:
            block = [Sentence(None, ref, False, when=when)] * WIDTH * READING_ROWS[service]
            out += [(Name('Torah reading', 'קריאת התורה'), block), (NO_NAME, [])]
        else:
            said = list(sentences(he))
            if not said:
                after_rubric = True
                if PSALM_24_RUBRIC.search(r):
                    next_name = PSALM_24
                continue
            said[0], prefix = prefix + said[0], ''
            if len(normal(said[-1])) == 1:
                prefix = said.pop()
            if not said:
                continue
            verse = VERSE in he or (was_verse and len(normal(he).split()) <= REFRAIN)
            refrain = len(said) == 1 and normal(said[0]) in REFRAINS
            new_row = not refrain and (
                max(len(said), previous) >= PARAGRAPH
                or verse != was_verse
                or (verse and after_rubric)
                or after_refrain
            )
            plain = [normal(s) for s in said]
            if any(is_full_length_kaddish(name) for name, _ in out):
                next_name = next((n for o, n in UNHEADED.items() if plain[0].startswith(o)), next_name)
            if next_name is not None:
                around = out[-1][0]
                out.append((next_name, []))
                next_name = around if next_name is PSALM_24 else None
            if is_full_length_kaddish(out[-1][0]) and KADDISH_END.match(plain[0]):
                next_name = NO_NAME
            opened = next((len(o) - 1 for o in OPENERS if tuple(plain[: len(o)]) == o), None)
            out[-1][1].extend(
                Sentence(s, ref, new_row and i == 0, refrain, i == opened, when)
                for i, s in enumerate(said)
            )
            previous, was_verse, after_rubric, after_refrain = len(said), verse, False, refrain
    return [p for p in out if p[1]]


def read_service(lines):
    """service.csv as {section: (its Name, its Paragraphs)}. Stops at a row that would otherwise go
    missing from the map."""

    def stop(row, problem):
        raise SystemExit(f"{SERVICE.name}: {row['section']} {row['ref']}: {problem}")

    service = {}
    for row in csv.DictReader(lines, strict=True):
        section = row['section']
        if None in row or None in row.values():
            stop(row, 'too many or too few cells')
        if not row['ref']:
            if section in service:
                stop(row, 'a second row with no ref')
            service[section] = (Name(row['english'], row['text']), [])
            continue
        if section not in service:
            stop(row, 'no row before it names the section')
        paragraphs = service[section][1]
        if not row['ref'].isdecimal() or (paragraphs and int(row['ref']) <= int(paragraphs[-1].ref)):
            stop(row, "a section's refs must count up")
        when = tuple(row['when'].split('; ')) if row['when'] else ()
        if unknown := set(when) - OCCASIONS:
            stop(row, f'{sorted(unknown)} not in OCCASIONS')
        if row['part'] and row['part'] not in PARTS:
            stop(row, f"{row['part']!r} not in PARTS")
        if paragraphs and bool(row['part']) != bool(paragraphs[0].part):
            stop(row, 'only some of the section has a part')
        if paragraphs and row['part'] != paragraphs[-1].part and any(p.part == row['part'] for p in paragraphs):
            stop(row, f"back to {row['part']!r} after another part")
        paragraphs.append(Paragraph(row['part'], row['ref'], row['english'], when, row['text']))
    return service


def unsettled(service):
    """The siddur's paragraphs whose instruction names an occasion when neither they nor the next
    paragraph say when they are said."""
    return [
        f'{section} {p.ref}: {p.english}'
        for section, (_, paragraphs) in service.items()
        if section.startswith('Siddur, ')
        for p, after in zip_longest(paragraphs, paragraphs[1:])
        if NAMES_OCCASION.search(p.english) and not is_header(p.text) and not p.when and not (after and after.when)
    ]


def section_key(book, section):
    """What service.csv calls a Section of a book."""
    return ', '.join([book, *section.path.split('/')])


def sections_of(sections):
    return [Section(s) if isinstance(s, str) else s for s in sections]


def unread(service):
    """The sections no day says."""
    said = {
        section_key(of.book, s) for of in DAYS.values() for _, _, some in of.services for s in sections_of(some)
    }
    return sorted(service.keys() - said)


def pieces(service, book, section, says, marks):
    """The Name of a Section and its (Hebrew, English, ref, when) pieces, less what is said on none
    of the occasions in `says` or `marks`."""
    key = section_key(book, section)
    if key not in service:
        raise SystemExit(f'{SERVICE.name} has no section {key}')
    name, paragraphs = service[key]
    path = key.removeprefix(f'{book}, ')
    if section.part:
        paragraphs = [p for p in paragraphs if p.part == section.part]
        if not paragraphs:
            raise SystemExit(f'{SERVICE.name}: {book}, {path} has no part {section.part!r}')
    out = []
    for p in paragraphs:
        always = not p.when or not says.isdisjoint(p.when)
        when = None if always else next((marks[w] for w in p.when if w in marks), None)
        if always or when:
            # sefaria.org loads a piece as '<book>, <section>, <subsection> <n>'.
            out.append((p.text, p.english, f'{BOOKS[book]}, {path} {p.ref}', when))
    return section.name or name, out


def mourners_kaddish(service):
    for section in service:
        book, path = section.split(', ', 1)
        if book == 'Siddur' and path.startswith('Weekdays, '):
            _, said = pieces(service, book, Section(path.replace(', ', '/')), {ALWAYS}, {})
            for name, sentences in prayers(said, []):
                if name.he == MOURNERS_KADDISH.he or name.en == MOURNERS_KADDISH.en:
                    return sentences
    raise SystemExit("no Mourner's Kaddish printed")


def read_groups():
    """collapse.json as {the ref of a prayer's first piece of text: its group's Name}."""
    return {
        ref: Name(group['name'], group['he'])
        for group in json.loads(COLLAPSE.read_text())
        for prayer in group['prayers']
        for ref in prayer['starts']
    }


def collapse(sections, groups):
    """A service's sections with each group's prayers run together under its name, a row each. A
    section of only a group takes its name, and joins the section before it if that is the same
    group."""
    names = set(groups.values())
    out = []
    for section, ps in sections:
        joined = []
        for name, said in ps:
            group = groups.get(said[0].piece)
            if group:
                name, said = group, [s._replace(row=i == 0) for i, s in enumerate(said)]
            if group and joined and joined[-1][0] == group:
                joined[-1][1].extend(said)
            else:
                joined.append((name, said))
        if len(joined) == 1 and joined[0][0] in names:
            section = joined[0][0]
            if out and out[-1][0] == section:
                out[-1][1][0][1].extend(joined[0][1])
                continue
        out.append((section, joined))
    return out


def day(service, of, kaddish):
    """A Day's [(service, its Name, [(section Name, prayers)])]. Sections in a row with one name are
    one."""

    def joined(sections, slug, name):
        says = of.says | {ALWAYS, name} | ({MAARIV} if slug in EVENINGS else set())
        said = (pieces(service, of.book, s, says, of.marks) for s in sections_of(sections))
        for section, run in groupby(said, key=lambda s: s[0]):
            yield section, prayers([piece for _, some in run for piece in some], kaddish, slug)

    return [
        (slug, Name(name, SERVICE_HE[slug]), list(joined(sections, slug, name)))
        for slug, name, sections in of.services
    ]


def prayers_in(services):
    """Each prayer of a day, as its sentences."""
    return [said for _, _, sections in services for _, ps in sections for _, said in ps]


def said_in(services):
    """Every sentence of a day's services, in order."""
    return [s for said in prayers_in(services) for s in said]


# The Tanakh prints a word as written, in parentheses, before how it is read; the siddur has
# the reading. It writes הללו־יה as two words, the siddur as one.
KETIV = re.compile(r'\([^)]*\)')
HALLELUYAH = re.compile(r'(?<!\S)הללו יה(?!\S)')
# A row of quotes.csv; `words` is their skeleton(), `verse` a (book, ch, v), or None.
Quote = namedtuple('Quote', 'words verse section')
# Letters a spelling may add or leave out inside a word (מלא and חסר).
VOWEL_LETTERS = re.compile(r'(?<=\S)[וי]')


def skeleton(text):
    return [VOWEL_LETTERS.sub('', w) for w in text.split()]


def runs(words):
    return [tuple(words[i : i + RUN]) for i in range(len(words) - RUN + 1)]


def place(phrase, words):
    """Where a phrase's words first are, in a row, among these; None if they are not."""
    return next((i for i in range(len(words) - len(phrase) + 1) if words[i : i + len(phrase)] == phrase), None)


@cache
def tanakh():
    """{(book, ch, v): its Hebrew}."""
    texts = json.loads((TANAKH / 'all-texts.json').read_text())
    return {
        (book, ch, v): verse['he']
        for book, chapters in texts.items()
        for ch, verses in chapters.items()
        for v, verse in verses.items()
    }


def tanakh_index(quotes=()):
    """Every run of RUN words in the Tanakh, with the verses it is in: {run: [(book, ch, v)]}, without
    the runs of the quotes that name no verse."""
    index = {}
    for ref, he in tanakh().items():
        for run in runs(skeleton(HALLELUYAH.sub('הללויה', normal(KETIV.sub(' ', he))))):
            index.setdefault(run, []).append(ref)
    for quote in quotes:
        if not quote.verse:
            for run in runs(quote.words):
                index.pop(run, None)
    return index


def read_quotes(lines):
    """quotes.csv as Quotes."""
    quotes = []
    for row in csv.DictReader(lines):
        words, verse = skeleton(normal(row['words'])), re.fullmatch(r'(.+) (\d+):(\d+)', row['verse'])
        if row['verse'] and not (verse and verse.groups() in tanakh()):
            raise SystemExit(f'{QUOTES.name}: no verse {row["verse"]!r}')
        if not verse and (len(words) < RUN or row['section']):
            raise SystemExit(f'{QUOTES.name}: {row["words"]!r} needs a verse, or {RUN} words and no section')
        quotes.append(Quote(words, verse and verse.groups(), row['section']))
    return quotes


def unsaid(quotes, built):
    """The words of each quote that no sentence of its section says."""
    said = {
        (section.en, s.text)
        for services in built.values()
        for _, _, sections in services
        for section, ps in sections
        for _, sentences in ps
        for s in sentences
        if s.text
    }
    said = [(section, skeleton(normal(text))) for section, text in said]
    return [
        ' '.join(q.words)
        for q in quotes
        if not any(q.section in ('', section) and place(q.words, w) is not None for section, w in said)
    ]


@cache
def canon():
    """{book: (its place in the Tanakh, its section)}."""
    structure = json.loads((TANAKH / 'tanakh-structure.json').read_text())
    return {b['name']: (i, b['section']) for i, b in enumerate(structure['books'])}


def part(book):
    if book == 'Psalms':
        return 'psalms'
    return {'torah': 'torah', 'neviim': 'prophets', 'ketuvim': 'writings'}[canon()[book][1]]


def quoted(text, index, quotes=(), near=()):
    """The verses a sentence quotes, each as ((book, ch, v), the normal() words it alone quotes, whether
    its words alone settle that), the one quoting most words first. A verse counts when one of `quotes`
    names it, or when it quotes RUN words no verse before it does: of parallel verses, such as Psalms
    105 and I Chronicles 16, only one. That is the nearest in its chapter to a verse of `near`, the
    verses quoted around the sentence as (whether in another paragraph, verse), the same paragraph's
    first; with none, the earlier in the Tanakh: a phrase in both the Torah and the Psalms is the
    Torah's."""
    w = skeleton(normal(text))
    words = {}
    for i, run in enumerate(runs(w)):
        for ref in index.get(run, ()):
            words.setdefault(ref, set()).update(range(i, i + RUN))
    named = {}
    for quote in quotes:
        if quote.verse and (at := place(quote.words, w)) is not None:
            named.setdefault(quote.verse, set()).update(range(at, at + len(quote.words)))
    matched = {ref: words.pop(ref, set()) for ref in named}
    found = []
    taken = set().union(*named.values())

    def distance(ref):
        book, ch, v = ref
        return min(
            ((elsewhere, abs(int(v) - int(other[2]))) for elsewhere, other in near if other[:2] == (book, ch)),
            default=(2, 0),
        )

    while words:
        most = max(len(covered - taken) for covered in words.values())
        if most < RUN:
            break
        tied = [ref for ref, covered in words.items() if len(covered - taken) == most]
        ref = min(tied, key=lambda r: (distance(r), canon()[r[0]][0], int(r[1]), int(r[2])))
        found.append((ref, words.pop(ref) - taken, len(tied) == 1))
        taken |= found[-1][1]
    found = [(ref, covered | matched[ref] - taken, False) for ref, covered in named.items()] + found
    return sorted(found, key=lambda f: -len(f[1]))


def quoted_in(said, index, quotes):
    """quoted() for each of a service's sentences, given as (its section's English name, Sentence)."""

    def find(section, s, near=()):
        return quoted(s.text or '', index, [q for q in quotes if q.section in ('', section)], near)

    # Not the verses named by hand: a few words of I Kings 8:56 say nothing of the sentence after them.
    certain = [[ref for ref, _, settled in find(section, s) if settled] for section, s in said]
    for i, (section, s) in enumerate(said):
        around = range(max(0, i - NEAR), min(len(said), i + NEAR + 1))
        near = [(said[j][1].piece != s.piece, ref) for j in around if j != i for ref in certain[j]]
        yield find(section, s, near)


def stretches(text, covered):
    """The runs of a sentence's words (split at spaces) that hold a covered normal() word, as
    start, end pairs of word numbers."""
    marked = []
    at = 0
    for word in text.split():
        n = len(normal(word).split())
        marked.append(any(i in covered for i in range(at, at + n)))
        at += n
    pairs = []
    for i, q in enumerate(marked):
        if q and (i == 0 or not marked[i - 1]):
            pairs.append(i)
        if q and (i + 1 == len(marked) or not marked[i + 1]):
            pairs.append(i + 1)
    return pairs


def sources(text, found):
    """The verses a sentence quotes, from quoted(), as [{ref, part, words}]."""
    return [
        {'ref': f'{book} {ch}:{v}', 'part': part(book), 'words': stretches(text, covered)}
        for (book, ch, v), covered, _ in found
    ]


def key(text):
    """A sentence's text for matching, or None when it is too short to count as a repeat (or is
    the Torah reading)."""
    k = normal(text or '')
    return k if len(k.split()) >= 3 else None


def square_ids(service):
    """The ids of a service's squares, one for each of its sentences in order."""
    return (f'{service}.{n}' for n in count())


def said_data(built):
    """said.json for the days' services, and each sentence's number in it by key(): every day's
    sections, and for each sentence its first square in each section that says it, as
    [section number, square id]. A section printed in two stretches is one section, and it is named
    only where its service's name does not say as much."""
    sections, places = [], {}
    for slug, services in built.items():
        for service, name, parts in services:
            numbers, ids = {}, square_ids(service)
            for part_name, ps in parts:
                if part_name.en not in numbers:
                    numbers[part_name.en] = len(sections)
                    section = {'day': slug, 'service': name.en}
                    if part_name.en != name.en and len({p.en for p, _ in parts}) > 1:
                        section['section'] = part_name.en
                    sections.append(section)
                for s in (s for _, said in ps for s in said):
                    id, k = next(ids), key(s.text)
                    if k:
                        places.setdefault(k, {}).setdefault(numbers[part_name.en], id)
    said = [[list(place) for place in where.items()] for where in places.values()]
    return {'sections': sections, 'said': said}, {k: i for i, k in enumerate(places)}


def day_data(slug, services, numbers, index, quotes=()):
    """A day's structure.json and texts.json. numbers: each sentence's place in said.json, by key()."""
    counts = Counter(key(s.text) for s in said_in(services))
    pieces, he = {}, {}

    def square(id, s, found):
        k = key(s.text)
        sq = {'id': id, 'piece': pieces.setdefault(s.piece, len(pieces))}
        if k:
            sq['repeats'] = min(counts[k], 5)
            sq['said'] = numbers[k]
        if s.row:
            sq['row'] = True
        if s.refrain:
            sq['refrain'] = True
        if s.opener:
            sq['opener'] = True
        if s.when:
            sq['when'] = s.when
        if s.text is None:
            sq['reading'] = True
            return sq
        he[id] = s.text
        if found:
            sq['sources'] = sources(s.text, found)
        return sq

    structure = {'day': slug, 'services': []}
    for service, name, sections in services:
        ids = square_ids(service)
        found = quoted_in([(section.en, s) for section, ps in sections for _, said in ps for s in said], index, quotes)
        structure['services'].append(
            {
                'slug': service,
                'name': name.en,
                'he': name.he,
                'sections': [
                    {
                        'name': section.en,
                        'he': section.he,
                        'prayers': [
                            {
                                'name': prayer.en,
                                'he': prayer.he,
                                'squares': [square(next(ids), s, next(found)) for s in said],
                            }
                            for prayer, said in ps
                        ],
                    }
                    for section, ps in sections
                ],
            }
        )
    # No English: Koren's is aligned with the Hebrew by piece, and not always rightly.
    texts = {'he': he, 'pieces': [{'ref': ref} for ref in pieces]}
    return structure, texts


def quotings(structure, he):
    """How many times a day quotes each verse and the first square that does, by the verse's ref.
    Squares in a row that quote different words of a verse, such as its two halves, quote it once
    between them, also when each half is said twice before the next."""
    quotes = {}
    for service in structure['services']:
        before = {}
        for sq in (sq for s in service['sections'] for p in s['prayers'] for sq in p['squares']):
            here = {}
            for source in sq.get('sources', []):
                ref, ends = source['ref'], source['words']
                text = he[sq['id']].split()
                words = {
                    w
                    for start, end in zip(ends[::2], ends[1::2])
                    for w in normal(' '.join(text[start:end])).split()
                }
                sayings = here[ref] = before.get(ref, [])
                unfinished = next((s for s in sayings if len(words & s) < RUN), None)
                if unfinished is None:
                    quotes.setdefault(ref, [0, sq['id']])[0] += 1
                    sayings.append(words)
                else:
                    unfinished |= words
            before = here
    return quotes


def verses_data(quotes):
    """verses.json: for each verse quoted, each day that quotes it, by its place in `days`, with how
    many times and the first square. quotes: each day's quotings(), by its slug."""
    refs = sorted(set().union(*quotes.values()))
    return {
        'days': list(quotes),
        'quoted': {ref: [[i, *q[ref]] for i, q in enumerate(quotes.values()) if ref in q] for ref in refs},
    }


def sentences_data(texts):
    """sentences.json: each different sentence of the days' texts, with how many squares say it on
    each day, in the order of `days`. texts: each day's texts.json, by its slug."""
    counts = {}
    for i, day_texts in enumerate(texts.values()):
        for text in day_texts['he'].values():
            counts.setdefault(text, [0] * len(texts))[i] += 1
    return {'days': list(texts), 'sentences': [list(item) for item in counts.items()]}


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n')


def report(slug, structure, texts, said):
    squares = [
        sq
        for service in structure['services']
        for section in service['sections']
        for prayer in section['prayers']
        for sq in prayer['squares']
    ]
    words = sum(len(normal(t).split()) for t in texts['he'].values())
    quoted = [sq['sources'][0]['part'] for sq in squares if 'sources' in sq]
    spread = Counter(
        ' '.join(dict.fromkeys(said['sections'][section]['day'] for section, _ in said['said'][sq['said']]))
        for sq in squares
        if 'said' in sq
    ).most_common()
    print(
        f'{slug}: {len(squares)} squares, {words} words; {len(quoted)} quote the Tanakh '
        f'({len(quoted) / len(squares):.0%}) {dict(Counter(quoted).most_common())}; '
        f'days saying each: {dict(spread)}; '
        f'said only: {dict(Counter(sq["when"] for sq in squares if "when" in sq).most_common())}'
    )


def build_days():
    """Each day() of DAYS, from service.csv."""
    with SERVICE.open(encoding='utf-8-sig', newline='') as lines:
        service = read_service(lines)
    if missing := unsettled(service):
        raise SystemExit(f'{SERVICE.name}: say when, or {ALWAYS!r}:\n' + '\n'.join(missing))
    if left := unread(service):
        raise SystemExit(f'{SERVICE.name}: no day says {left}')
    for slug, of in DAYS.items():
        if unknown := (of.says | of.marks.keys()) - OCCASIONS:
            raise SystemExit(f'{slug}: {sorted(unknown)} not in OCCASIONS')
    kaddish = mourners_kaddish(service)
    return {slug: day(service, of, kaddish) for slug, of in DAYS.items()}


def main():
    built = build_days()
    groups = read_groups()
    starts = {said[0].piece for services in built.values() for said in prayers_in(services)}
    if missing := groups.keys() - starts:
        raise SystemExit(f'{COLLAPSE.name}: no prayer starts at {sorted(missing)}')
    built = {
        slug: [(service, name, collapse(sections, groups)) for service, name, sections in services]
        for slug, services in built.items()
    }
    said, numbers = said_data(built)
    write(OUT / 'said.json', said)
    with QUOTES.open(encoding='utf-8-sig', newline='') as lines:
        by_hand = read_quotes(lines)
    if missing := unsaid(by_hand, built):
        raise SystemExit(f'{QUOTES.name}: not said: {missing}')
    index = tanakh_index(by_hand)
    quotes, all_texts = {}, {}
    for slug, services in built.items():
        structure, day_texts = day_data(slug, services, numbers, index, by_hand)
        write(OUT / slug / 'structure.json', structure)
        write(OUT / slug / 'texts.json', day_texts)
        report(slug, structure, day_texts, said)
        quotes[slug] = quotings(structure, day_texts['he'])
        all_texts[slug] = day_texts
    write(OUT / 'verses.json', verses_data(quotes))
    write(OUT / 'sentences.json', sentences_data(all_texts))


if __name__ == '__main__':
    main()
