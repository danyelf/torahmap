"""Write the liturgy map's data: each day of the Koren siddur, a square per sentence.

    python3 -I scripts/liturgy/build.py [raw-dir]

<raw-dir> (default ~/data/torahmap/liturgy/raw, filled by download.sh) holds Sefaria's merged
Koren siddur and its Rosh HaShana and Yom Kippur machzorim, Hebrew and English, as BOOKS names
them. Writes public/data/liturgy/<day>/structure.json and texts.json, and said.json, verses.json and
sentences.json for the five days together, and prints each day's squares, words and how much of it
quotes the Tanakh. The English edition is read alongside the Hebrew, piece for piece: it names each
prayer and carries the rubrics.
"""

import json
import re
import sys
from collections import Counter, namedtuple
from difflib import SequenceMatcher
from functools import cache
from itertools import count
from pathlib import Path

# What a service, section or prayer is called, in English and Hebrew.
Name = namedtuple('Name', 'en he')
NO_NAME = Name('', '')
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
# {day: (book, [(service, its name, sections)])}, services in the order said, evening first. A
# section is a path into the book, or (path, start, stop) for the pieces of it said that day, with
# a Name after them where Sefaria's is wrong for those pieces.
DAYS = {
    # A Monday.
    'weekday': (
        'siddur',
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
                        'Avinu Malkenu',
                        'Tahanun',
                        'Conclusion of the Service',
                        'The Daily Psalm',
                        'Readings after the Service',
                    ]
                ],
            ),
            ('minha', 'Minha', ['Weekdays/Minha for Weekdays']),
        ],
    ),
    'shabbat': (
        'siddur',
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
    ),
    # The first day of Sukkot, on a weekday: the Shabbat services with the festival Amida in place
    # of Shabbat's (Koren's page jumps).
    'yom-tov': (
        'siddur',
        [
            (
                'maariv',
                "Ma'ariv",
                [
                    ("Shabbat/Ma'ariv for Shabbat and Yom Tov", 0, 32),
                    'Festivals/Amida for Yom Tov',
                    ("Shabbat/Ma'ariv for Shabbat and Yom Tov", 92, None),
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
                    ('Shabbat/Musaf for Shabbat', 0, 22),
                    'Festivals/Musaf for Festivals',
                    'Festivals/Birkat Kohanim',
                    'Festivals/Hoshanot',
                    ('Shabbat/Musaf for Shabbat', 91, None, CONCLUSION),
                ],
            ),
            (
                'minha',
                'Minha',
                [
                    ('Shabbat/Minha for Shabbat and Yom Tov', 0, 17),
                    'Festivals/Amida for Yom Tov',
                    ('Shabbat/Minha for Shabbat and Yom Tov', 118, None),
                ],
            ),
        ],
    ),
    # The first day.
    'rosh-hashanah': (
        'rh',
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
                    ("First Day/Leader's Repetition for Musaf", 0, 357),
                    ("First Day/Leader's Repetition for Musaf", 357, None, CONCLUSION),
                ],
            ),
            # On a weekday Minha has no Torah reading.
            ('minha', 'Minha', [('Minha', 0, 15), ('Minha', 63, None), 'Tashlikh']),
        ],
    ),
    'yom-kippur': (
        'yk',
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
                    ('Yom Kippur Evening/Avinu Malkenu', 0, 55),
                    ('Yom Kippur Evening/Avinu Malkenu', 55, None, CONCLUSION),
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
    ),
}
# A row starts at a piece of at least PARAGRAPH sentences and at the one after it, where verse (a
# piyut's stanzas, whose half-lines are split by ' / ') meets prose, and at verse after a rubric:
# the machzorim give piyutim no headers. A piece of at most REFRAIN words after verse is the
# piyut's refrain, and counts as verse.
PARAGRAPH = 4
VERSE = ' / '
REFRAIN = 6
BOOKS = {
    'siddur': 'koren',
    'rh': 'koren-rh',
    'yk': 'koren-yk',
}
# A solid block of this many rows stands for the Torah reading, at the rubric that follows it.
# The machzorim print the reading and Haftara: those prayers are left out.
READING = re.compile(r'^After the reading, the oleh says')
READING_ROWS = {'shacharit': 2, 'minha': 1}
READING_TEXT = re.compile(r'^(TORAH READING|MAFTIR|HAFTARA)\b')
OTHER_DAYS = ('Sunday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat')
# The width of a prayer, in squares; PRAYER_WIDTH in apps/liturgy/src/layout.ts must match.
WIDTH = 12

HEADER = re.compile(r'<b>(.*?)</b>')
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
# The prayers said only on occasion, in groups; edited by hand.
COLLAPSE = Path(__file__).parent / 'collapse.json'
OUT = TANAKH / 'liturgy'
# A sentence quotes a verse when it shares a run of RUN words with it.
RUN = 4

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

# One square: its Hebrew sentence (None for the Torah reading), the Sefaria ref of the piece it is
# in, and whether it starts a row.
Sentence = namedtuple('Sentence', 'text piece row refrain opener', defaults=(False, False))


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


def rubric(en):
    """The English instruction a piece is made of, or None."""
    m = INSTRUCTION.match(en.strip())
    return TAG.sub('', m.group(1)).strip() if m else None


def is_header(he):
    return bool(re.fullmatch(r'\s*<b>[^<]*</b>\s*', he))


def unpointed(he):
    """Hebrew markup as plain letters, without its vowels and marks."""
    return ' '.join(MARKS.sub('', TAG.sub(' ', he)).split())


def heading(schema, path):
    """The Hebrew title of the schema node at `path`, a list of its nodes' English titles."""
    node = schema
    for key in path:
        node = next(n for n in node['nodes'] if n.get('enTitle', n.get('title')) == key)
    return node['heTitle']


def title(name):
    return ' '.join(w.capitalize() for w in name.replace('’', "'").split())


def is_full_length_kaddish(name):
    return 'קדיש' in name.he and 'חצי' not in name.he


def shape(piece, english):
    """H a header, R an instruction alone (or no Hebrew), T text."""
    if english:
        if re.fullmatch(r'\s*(<small>)?<b>.*?</b>(</small>)?\s*', piece):
            return 'H'
        return 'R' if rubric(piece) is not None and not normal(piece) else 'T'
    if is_header(piece):
        return 'H'
    return 'T' if normal(piece) else 'R'


def aligned(he_pieces, en_pieces):
    """Pair each Hebrew piece with its English one. The two editions differ by a piece or two
    in some sections, so they are matched by shape, not position; a Hebrew piece with no match
    gets ''."""
    a = ''.join(shape(p, False) for p in he_pieces)
    b = ''.join(shape(p, True) for p in en_pieces)
    pairs = []
    for op, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        for k in range(i2 - i1):
            same = op == 'equal' or (op == 'replace' and i2 - i1 == j2 - j1)
            pairs.append((he_pieces[i1 + k], en_pieces[j1 + k] if same else ''))
    return pairs


def prayers(pieces, kaddish, service=''):
    """A section's prayers under Koren's headers, from its (Hebrew, English, ref) pieces:
    [(Name, [Sentence])].

    Keeps only Monday's daily psalm, and writes out the Mourner's Kaddish where the book only
    points to it.
    """
    out, skipping, reading, previous = [(NO_NAME, [])], False, False, 0
    was_verse, after_rubric, after_refrain = False, False, False
    # The name the next piece starts a prayer of, when it is known before the piece is read.
    next_name = None
    # A letter Koren prints apart from the rest of its word, as the ו before an insert.
    prefix = ''
    for he, en, ref in pieces:
        r = rubric(en) if not normal(he) else None
        kaddish_here = bool(r and KADDISH_REFERENCE.match(r))
        if r and r.split(':')[0] in OTHER_DAYS:
            skipping = True
        if skipping:
            skipping = not kaddish_here
            continue
        if is_header(he):
            m = HEADER.search(en)
            name = TAG.sub('', m.group(1)) if m else TAG.sub('', he)
            reading = bool(READING_TEXT.match(name))
            if not reading:
                out.append((Name(title(name), unpointed(he)), []))
                next_name = None
        elif reading:
            continue
        elif kaddish_here:
            out += [(MOURNERS_KADDISH, list(kaddish)), (NO_NAME, [])]
        elif r and READING.match(r) and service in READING_ROWS:
            block = [Sentence(None, ref, False)] * WIDTH * READING_ROWS[service]
            out += [(Name('Torah reading', 'קריאת התורה'), block), (NO_NAME, [])]
        else:
            said = list(sentences(he))
            if not said:
                after_rubric = True
                if r and PSALM_24_RUBRIC.search(r):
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
                Sentence(s, ref, new_row and i == 0, refrain, i == opened)
                for i, s in enumerate(said)
            )
            previous, was_verse, after_rubric, after_refrain = len(said), verse, False, refrain
    return [p for p in out if p[1]]


def books(raw):
    """Each book's (Hebrew, English, title, schema)."""
    out = {}
    for b, name in BOOKS.items():
        he, en = (json.loads((raw / f'{name}.{lang}.json').read_text()) for lang in ('he', 'en'))
        out[b] = (he['text'], en['text'], he['title'], he['schema'])
    return out


def pairs(he, en, book, section):
    """A section's (Hebrew, English, ref) pieces; a range of them counts the Hebrew pieces."""
    path, start, stop, *_ = section if isinstance(section, tuple) else (section, None, None)
    keys = path.split('/')
    for key in keys:
        he, en = he[key], en[key]
    # sefaria.org loads a piece as '<book>, <section>, <subsection> <n>', n counted from 1.
    ref = ', '.join([book, *keys])
    return [(h, e, f'{ref} {n}') for n, (h, e) in enumerate(aligned(he, en), 1)][start:stop]


def mourners_kaddish(he, en, book, _schema):
    for section in he['Weekdays']:
        for name, said in prayers(pairs(he, en, book, f'Weekdays/{section}'), []):
            if name.he == MOURNERS_KADDISH.he or name.en == MOURNERS_KADDISH.en:
                return said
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


def day(he, en, book, schema, services, kaddish):
    """[(service, its Name, [(section Name, prayers)])]."""

    def section(s, service):
        path, *part = s if isinstance(s, tuple) else (s,)
        path = path.split('/')
        name = part[2] if len(part) > 2 else Name(path[-1], heading(schema, path))
        return name, prayers(pairs(he, en, book, s), kaddish, service)

    return [
        (service, Name(name, SERVICE_HE[service]), [section(s, service) for s in sections])
        for service, name, sections in services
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
# Whole verses the runs miss, spelt a letter apart: a sentence containing one of these quotes
# that verse.
QUOTES = {
    'בידך אפקיד רוחי פדיתה אותי': ('Psalms', '31', '6'),
    'מזמור שיר ליום השבת': ('Psalms', '92', '1'),
    'שגיאות מי יבין מנסתרות נקני': ('Psalms', '19', '13'),
    'מי כמכה באלם יהוה מי כמכה נאדר בקדש': ('Exodus', '15', '11'),
    'כי אתה אדני טוב וסלח ורב חסד לכל קראיך': ('Psalms', '86', '5'),
    'למה יאמרו הגוים איה נא אלהיהם': ('Psalms', '115', '2'),
    'כי חק לישראל הוא משפט לאלהי יעקב': ('Psalms', '81', '5'),
}
# Letters a spelling may add or leave out inside a word (מלא and חסר).
VOWEL_LETTERS = re.compile(r'(?<=\S)[וי]')


def skeleton(text):
    return [VOWEL_LETTERS.sub('', w) for w in text.split()]


def tanakh_index():
    """Every run of RUN words in the Tanakh, with the verses it is in: {run: [(book, ch, v)]}."""
    texts = json.loads((TANAKH / 'all-texts.json').read_text())
    index = {}
    for book, chapters in texts.items():
        for ch, verses in chapters.items():
            for v, verse in verses.items():
                w = skeleton(HALLELUYAH.sub('הללויה', normal(KETIV.sub(' ', verse['he']))))
                for i in range(len(w) - RUN + 1):
                    index.setdefault(tuple(w[i : i + RUN]), []).append((book, ch, v))
    return index


@cache
def canon():
    """{book: (its place in the Tanakh, its section)}."""
    structure = json.loads((TANAKH / 'tanakh-structure.json').read_text())
    return {b['name']: (i, b['section']) for i, b in enumerate(structure['books'])}


def part(book):
    if book == 'Psalms':
        return 'psalms'
    return {'torah': 'torah', 'neviim': 'prophets', 'ketuvim': 'writings'}[canon()[book][1]]


def quoted(text, index):
    """The verses a sentence quotes, each as ((book, ch, v), the normal() words it alone quotes),
    the one quoting most words first. A verse counts when it quotes RUN words no verse before it
    in the list does: of parallel verses, such as Psalms 105 and I Chronicles 16, only one."""
    n = normal(text).split()
    found = []
    for phrase, ref in QUOTES.items():
        p = phrase.split()
        at = next((i for i in range(len(n) - len(p) + 1) if n[i : i + len(p)] == p), None)
        if at is not None:
            found.append((ref, set(range(at, at + len(p)))))
    w = skeleton(' '.join(n))
    words = {}
    for i in range(len(w) - RUN + 1):
        for ref in set(index.get(tuple(w[i : i + RUN]), ())):
            words.setdefault(ref, set()).update(range(i, i + RUN))
    for ref, _ in found:
        words.pop(ref, None)
    taken = set().union(*(covered for _, covered in found))
    while words:
        # Between verses that quote as many words, the earlier in the Tanakh: a phrase in both
        # the Torah and the Psalms is the Torah's.
        ref = max(words, key=lambda r: (len(words[r] - taken), -canon()[r[0]][0], -int(r[1]), -int(r[2])))
        if len(words[ref] - taken) < RUN:
            break
        found.append((ref, words.pop(ref) - taken))
        taken |= found[-1][1]
    return found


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


def sources(text, index):
    """The verses a sentence quotes, as [{ref, part, words}]."""
    return [
        {'ref': f'{book} {ch}:{v}', 'part': part(book), 'words': stretches(text, covered)}
        for (book, ch, v), covered in quoted(text, index)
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


def day_data(slug, services, numbers, index):
    """A day's structure.json and texts.json. numbers: each sentence's place in said.json, by key()."""
    counts = Counter(key(s.text) for s in said_in(services))
    pieces, he = {}, {}

    def square(id, s):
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
        if s.text is None:
            sq['reading'] = True
            return sq
        he[id] = s.text
        found = sources(s.text, index)
        if found:
            sq['sources'] = found
        return sq

    structure = {'day': slug, 'services': []}
    for service, name, sections in services:
        ids = square_ids(service)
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
                                'squares': [square(next(ids), s) for s in said],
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
        f'days saying each: {dict(spread)}'
    )


def main():
    raw = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'data/torahmap/liturgy/raw'
    texts = books(raw)
    kaddish = mourners_kaddish(*texts['siddur'])
    built = {slug: day(*texts[book], services, kaddish) for slug, (book, services) in DAYS.items()}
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
    index = tanakh_index()
    quotes, all_texts = {}, {}
    for slug, services in built.items():
        structure, day_texts = day_data(slug, services, numbers, index)
        write(OUT / slug / 'structure.json', structure)
        write(OUT / slug / 'texts.json', day_texts)
        report(slug, structure, day_texts, said)
        quotes[slug] = quotings(structure, day_texts['he'])
        all_texts[slug] = day_texts
    write(OUT / 'verses.json', verses_data(quotes))
    write(OUT / 'sentences.json', sentences_data(all_texts))


if __name__ == '__main__':
    main()
