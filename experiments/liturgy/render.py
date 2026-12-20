"""Draw days of the Koren siddur as maps of squares, one per sentence.

    python3 -I experiments/liturgy/render.py <raw-dir> <out-dir> [paragraph|piece|header] [sentences]

<raw-dir> holds Sefaria's merged.json of the Koren siddur and its Rosh HaShana and Yom Kippur
machzorim, Hebrew and English, as BOOKS names them. Each day is a band of services, evening
first. Writes repeats.svg (how often the day says a sentence), shared.svg (on how many of the
days it is said) and sources.svg (the part of the Tanakh it quotes, matched against the repo's
public/data). The English edition is read alongside the Hebrew, piece for piece: it names
each prayer and carries the rubrics.
"""

import json
import re
import sys
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path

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
SHABBAT_MORNING = [
    'Shabbat/Shaharit for Shabbat and Yom Tov',
    'Shabbat/Pesukei DeZimra',
    'Shabbat/Nishmat',
    'Shabbat/Blessings of the Shema',
]
# A day: (title, book, [(service, sections)]). A section is a path into the book, or
# (path, start, stop) for the pieces of it said that day.
DAYS = [
    (
        'Weekday (Monday)',
        'siddur',
        [
            ("Ma'ariv", ["Weekdays/Ma'ariv for Weekdays"]),
            (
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
            ('Minha', ['Weekdays/Minha for Weekdays']),
        ],
    ),
    (
        'Shabbat',
        'siddur',
        [
            ('Friday night', ['Shabbat/Kabbalat Shabbat', "Shabbat/Ma'ariv for Shabbat and Yom Tov"]),
            (
                'Shacharit',
                SIDDUR_MORNING
                + SHABBAT_MORNING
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
            ('Musaf', ['Shabbat/Musaf for Shabbat']),
            ('Minha', ['Shabbat/Minha for Shabbat and Yom Tov']),
            (
                "Motza'ei Shabbat",
                ["Shabbat/Ma'ariv for Motza'ei Shabbat", 'Shabbat/Havdala at Home'],
            ),
        ],
    ),
    # The Shabbat services, with the festival Amida in place of Shabbat's (Koren's page jumps).
    (
        'Yom Tov (first day of Sukkot, on a weekday)',
        'siddur',
        [
            (
                "Ma'ariv",
                [
                    ("Shabbat/Ma'ariv for Shabbat and Yom Tov", 0, 32),
                    'Festivals/Amida for Yom Tov',
                    ("Shabbat/Ma'ariv for Shabbat and Yom Tov", 92, None),
                ],
            ),
            (
                'Shacharit',
                SIDDUR_MORNING
                + SHABBAT_MORNING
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
                'Musaf',
                [
                    ('Shabbat/Musaf for Shabbat', 0, 22),
                    'Festivals/Musaf for Festivals',
                    'Festivals/Birkat Kohanim',
                    'Festivals/Hoshanot',
                    ('Shabbat/Musaf for Shabbat', 91, None),
                ],
            ),
            (
                'Minha',
                [
                    ('Shabbat/Minha for Shabbat and Yom Tov', 0, 17),
                    'Festivals/Amida for Yom Tov',
                    ('Shabbat/Minha for Shabbat and Yom Tov', 118, None),
                ],
            ),
        ],
    ),
    (
        'Rosh Hashanah (first day)',
        'rh',
        [
            ("Ma'ariv", ["Ma'ariv for Rosh HaShana"]),
            (
                'Shacharit',
                [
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
                'Musaf',
                ["First Day/Leader's Prayer", 'First Day/Musaf', "First Day/Leader's Repetition for Musaf"],
            ),
            # On a weekday Minha has no Torah reading.
            ('Minha', [('Minha', 0, 15), ('Minha', 63, None), 'Tashlikh']),
        ],
    ),
    (
        'Yom Kippur',
        'yk',
        [
            (
                'Kol Nidrei',
                ['Yom Kippur Eve/Tefilla Zaka', 'Yom Kippur Eve/Kol Nidrei'],
            ),
            (
                "Ma'ariv",
                [
                    'Yom Kippur Evening/' + s
                    for s in ["Ma'ariv for Yom Kippur", 'Selihot', 'Viduy', 'Avinu Malkenu']
                ],
            ),
            (
                'Shacharit',
                [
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
                        "Leader's Repetition for Shaharit",
                        'Avinu Malkenu',
                        'Reading of the Torah',
                        'Yekum Purkan',
                        'Yizkor',
                    ]
                ],
            ),
            (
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
            ("Motza'ei Yom Kippur", ["Ma'ariv for Motza'ei Yom Kippur", 'Havdala']),
        ],
    ),
]
# Where a prayer starts a new row: at each of Koren's pieces ('piece'), at a piece of at least
# PARAGRAPH sentences or the one after it ('paragraph'), or only at Koren's headers ('header').
# With 'paragraph', a row also starts where verse (a piyut's stanzas, whose half-lines are split
# by ' / ') meets prose, and at verse after a rubric: the machzorim give piyutim no headers.
# A piece of at most REFRAIN words after verse is the piyut's refrain, and counts as verse.
ROWS = 'paragraph'
PARAGRAPH = 4
VERSE = ' / '
REFRAIN = 6
# Whether each stanza starts a row (True), or a piyut's stanzas run on as one block.
STANZA_ROWS = True
BOOKS = {
    'siddur': 'koren',
    'rh': 'koren-rh',
    'yk': 'koren-yk',
}
# A solid block of this many rows stands for the Torah reading, at the rubric that follows it.
# The machzorim print the reading and Haftara: those prayers are left out.
READING = re.compile(r'^After the reading, the oleh says')
READING_ROWS = {'Shacharit': 2, 'Minha': 1}
READING_TEXT = re.compile(r'^(TORAH READING|MAFTIR|HAFTARA)\b')
OTHER_DAYS = ('Sunday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat')

S, GAP = 6, 1
STEP = S + GAP
WIDTH = 12
HEIGHT = 48
COLUMN_GAP = 16 * STEP
SERVICE_GAP = 8 * STEP
DAY_GAP = 60

HEADER = re.compile(r'<b>(.*?)</b>')
INSTRUCTION = re.compile(r'<i class="instruction">(.*?)</i>')
TAG = re.compile(r'<[^>]+>')
SENTENCE_END = re.compile(r'[\u05c3.:]')
MARKS = re.compile(r'[\u0591-\u05c7\u034f\u25b8\u25be\u25c2]')
# Koren's large letters are tagged inside the word.
INLINE = re.compile(r'</?(b|big|strong)>')
NOT_LETTER = re.compile(r'[^\u05d0-\u05ea ]+')
KADDISH_REFERENCE = re.compile(r"^Mourner[’']s Kaddish \(\s*(page \d+|(on )?previous page)\)$")
MOURNERS_KADDISH = "Mourner's Kaddish"


def normal(text):
    return ' '.join(NOT_LETTER.sub(' ', MARKS.sub('', text.replace('\u05be', ' '))).split())


def sentences(piece):
    """A piece's sentences; in verse, its half-lines, which end at ' / ' or a line break."""
    if VERSE in piece:
        piece = piece.replace('<br>', VERSE).replace(VERSE, '.')
    text = TAG.sub(' ', INSTRUCTION.sub(' ', INLINE.sub('', piece.replace('<br>', ' '))))
    for s in SENTENCE_END.split(text):
        if normal(s):
            yield s.strip()


def rubric(en):
    """The English instruction a piece is made of, or None."""
    m = INSTRUCTION.match(en.strip())
    return TAG.sub('', m.group(1)).strip() if m else None


def is_header(he):
    return bool(re.fullmatch(r'\s*<b>[^<]*</b>\s*', he))


def title(name):
    return ' '.join(w.capitalize() for w in name.split())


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


def prayers(pairs, kaddish, service=''):
    """A section's prayers under Koren's headers, from its aligned (Hebrew, English) pieces:
    [(name, [(text, sometimes, new_row)])].

    Keeps only Monday's daily psalm, and writes out the Mourner's Kaddish where the book only
    points to it.
    """
    out, skipping, reading, previous = [('', [])], False, False, 0
    was_verse, after_rubric = False, False
    for he, en in pairs:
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
                out.append((title(name), []))
        elif reading:
            continue
        elif kaddish_here:
            out += [(MOURNERS_KADDISH, list(kaddish)), ('', [])]
        elif r and READING.match(r) and service in READING_ROWS:
            out += [('Torah reading', [('', False, False)] * WIDTH * READING_ROWS[service]), ('', [])]
        else:
            said = list(sentences(he))
            if not said:
                after_rubric = True
                continue
            sometimes = he.lstrip().startswith('<small>')
            verse = VERSE in he or (was_verse and len(normal(he).split()) <= REFRAIN)
            new_row = ROWS == 'piece' or (
                ROWS == 'paragraph'
                and (
                    (max(len(said), previous) >= PARAGRAPH and (STANZA_ROWS or not (verse and was_verse)))
                    or verse != was_verse
                    or (verse and after_rubric)
                )
            )
            out[-1][1].extend((s, sometimes, new_row and i == 0) for i, s in enumerate(said))
            previous, was_verse, after_rubric = len(said), verse, False
    return [p for p in out if p[1]]


def books(raw):
    """Each book's (Hebrew, English) texts."""
    return {
        b: tuple(json.loads((raw / f'{name}.{lang}.json').read_text())['text'] for lang in ('he', 'en'))
        for b, name in BOOKS.items()
    }


def mourners_kaddish(he, en):
    for section, pieces in he['Weekdays'].items():
        for name, said in prayers(aligned(pieces, en['Weekdays'][section]), []):
            if name == 'קדיש יתום' or name.lower().replace('’', "'") == MOURNERS_KADDISH.lower():
                return said
    raise SystemExit("no Mourner's Kaddish printed")


def pairs(he, en, section):
    """A section's aligned pieces; a range of them counts the Hebrew pieces."""
    path, start, stop = section if isinstance(section, tuple) else (section, None, None)
    for key in path.split('/'):
        he, en = he[key], en[key]
    return aligned(he, en)[start:stop]


def day(he, en, services, kaddish):
    """[(service, [(section name, prayers)])]."""
    return [
        (
            service,
            [
                (
                    (s[0] if isinstance(s, tuple) else s).split('/')[-1],
                    prayers(pairs(he, en, s), kaddish, service),
                )
                for s in sections
            ],
        )
        for service, sections in services
    ]


def cells_of(said):
    """Each sentence's cell in a prayer WIDTH wide, starting a row where a sentence asks."""
    cells, i = [], 0
    for _, _, new_row in said:
        if new_row and i % WIDTH:
            i += WIDTH - i % WIDTH
        cells.append(i)
        i += 1
    return cells


def place(services, top):
    """Each sentence's square, (x, y, text, sometimes), and the labels, (x, y, text, size).

    A service flows down columns of at most HEIGHT rows, breaking only between prayers; a
    section starts after a one-row gap. Labels name the sections, or the prayers when a service
    is a single section.
    """
    squares, labels, x = [], [], 0
    for service, sections in services:
        labels.append((x, top - 8, service, 13))
        row = 0
        for section, ps in sections:
            if row:
                row += 1
            for n, (prayer, said) in enumerate(ps):
                cells = cells_of(said)
                rows = cells[-1] // WIDTH + 1
                if row and row + rows > HEIGHT:
                    x += WIDTH * STEP + COLUMN_GAP
                    row = 0
                y = top + row * STEP
                if n == 0 and len(sections) > 1:
                    labels.append((x, y, section, 7))
                elif len(sections) == 1 and prayer and rows > 1:
                    labels.append((x, y, prayer, 7))
                for i, (text, sometimes, _) in zip(cells, said):
                    squares.append(
                        (x + (i % WIDTH) * STEP, y + (i // WIDTH) * STEP, text, sometimes)
                    )
                row += rows
        x += WIDTH * STEP + COLUMN_GAP + SERVICE_GAP
    return squares, labels


def svg(days, color, legend):
    """days: [(title, squares, labels)], drawn one above the other."""
    w = max(x for _, sq, _ in days for x, *_ in sq) + 140
    h = max(y for _, sq, _ in days for _, y, *_ in sq) + 50
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'font-family="Helvetica"><rect width="100%" height="100%" fill="white"/>'
    ]
    for name, squares, labels in days:
        top = min(y for _, y, *_ in squares)
        out.append(f'<text x="0" y="{top - 30}" font-size="18" font-weight="bold">{name}</text>')
        for x, y, label, size in labels:
            if size > 10:
                out.append(f'<text x="{x}" y="{y}" font-size="{size}">{label}</text>')
            else:
                out.append(
                    f'<text x="{x + WIDTH * STEP + 3}" y="{y + 6}" font-size="{size}" '
                    f'fill="#555">{label}</text>'
                )
        for sq in squares:
            if sq[2]:
                out.append(
                    f'<rect x="{sq[0]}" y="{sq[1]}" width="{S}" height="{S}" fill="{color(sq)}"/>'
                )
            else:
                out.append(
                    f'<rect x="{sq[0]}" y="{sq[1]}" width="{STEP}" height="{STEP}" fill="#4f5963"/>'
                )
    for i, (label, c) in enumerate(legend):
        out.append(f'<rect x="{i * 190}" y="{h - 22}" width="9" height="9" fill="{c}"/>')
        out.append(f'<text x="{i * 190 + 13}" y="{h - 14}" font-size="11">{label}</text>')
    out.append('</svg>')
    return '\n'.join(out)


REPEAT_COLORS = ['#c9ced4', '#e6c229', '#e8833a', '#c2257a', '#5b2a86']
SHARED_COLORS = ['#c9ced4', '#b5e0cc', '#6cc3a0', '#1b9e77', '#0b5a43']
SOURCE_COLORS = {
    'Torah': '#c2412d',
    'Prophets': '#2f6db5',
    'Psalms': '#e6a817',
    'Other Writings': '#7a4fa3',
}
TANAKH = Path(__file__).parents[2] / 'public' / 'data'
# A sentence quotes the Tanakh when runs of RUN words found there cover at least QUOTED of it.
RUN = 4
QUOTED = 0.6


# The Tanakh prints a word as written, in parentheses, before how it is read; the siddur has
# the reading. It writes הללו־יה as two words, the siddur as one.
KETIV = re.compile(r'\([^)]*\)')
HALLELUYAH = re.compile(r'(?<!\S)הללו יה(?!\S)')
# The words that introduce a quotation; coverage counts only the words after the last of them.
CITATION = {'ככתוב', 'וכתוב', 'כתוב', 'שנאמר', 'ונאמר', 'כאמור'}
# Whole verses the runs miss, behind a lead-in or spelt a letter apart: a sentence containing
# one of these is that verse.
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


def canon(cache={}):
    """{book: (its place in the Tanakh, its section)}."""
    if not cache:
        structure = json.loads((TANAKH / 'tanakh-structure.json').read_text())
        cache.update((b['name'], (i, b['section'])) for i, b in enumerate(structure['books']))
    return cache


def part(book):
    if book == 'Psalms':
        return 'Psalms'
    return {'torah': 'Torah', 'neviim': 'Prophets', 'ketuvim': 'Other Writings'}[canon()[book][1]]


def match(text, index):
    """How much of a sentence runs found in the Tanakh cover, and how many runs each verse has."""
    w = normal(text).split()
    cited = [i for i, word in enumerate(w) if word in CITATION]
    if cited:
        w = w[cited[-1] + 1 :]
        w = w[1:] if w[:1] == ['לאמר'] else w
    w = skeleton(' '.join(w))
    covered, refs = set(), Counter()
    for i in range(len(w) - RUN + 1):
        found = index.get(tuple(w[i : i + RUN]))
        if found:
            covered.update(range(i, i + RUN))
            refs.update(set(found))
    return (len(covered) / len(w) if w else 0), refs


def source(text, index):
    """The verse a sentence quotes, (book, ch, v), or None."""
    n = normal(text)
    for phrase, ref in QUOTES.items():
        if phrase in n:
            return ref
    coverage, refs = match(text, index)
    if coverage < QUOTED:
        return None
    # Between verses that match equally, the earlier in the Tanakh: a phrase in both the Torah
    # and the Psalms is the Torah's.
    return max(refs, key=lambda r: (refs[r], -canon()[r[0]][0], -int(r[1]), -int(r[2])))


def key(text):
    """A sentence's text for matching, or None when it is too short to count as a repeat."""
    k = normal(text)
    return k if len(k.split()) >= 3 else None


def main():
    global ROWS, PARAGRAPH
    ROWS = sys.argv[3] if len(sys.argv) > 3 else ROWS
    PARAGRAPH = int(sys.argv[4]) if len(sys.argv) > 4 else PARAGRAPH
    texts = books(Path(sys.argv[1]))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    kaddish = mourners_kaddish(*texts['siddur'])

    placed, top = [], 60
    for name, book, services in DAYS:
        squares, labels = place(day(*texts[book], services, kaddish), top)
        counts = Counter(key(sq[2]) for sq in squares)
        placed.append((name, squares, labels, counts))
        top = max(y for _, y, *_ in squares) + DAY_GAP + 40

    def days_saying(sq):
        k = key(sq[2])
        return sum(k in c for *_, c in placed) if k else 1

    colored = [(name, squares, labels) for name, squares, labels, _ in placed]
    by_day = {id(sq): c for _, squares, _, c in placed for sq in squares}

    def repeats(sq):
        k = key(sq[2])
        return REPEAT_COLORS[min(by_day[id(sq)][k] if k else 1, 5) - 1]

    (out / 'repeats.svg').write_text(
        svg(
            colored,
            repeats,
            [
                ('said once that day', REPEAT_COLORS[0]),
                ('twice', REPEAT_COLORS[1]),
                ('3 times', REPEAT_COLORS[2]),
                ('4 times', REPEAT_COLORS[3]),
                ('5 or more', REPEAT_COLORS[4]),
            ],
        )
    )
    index = tanakh_index()
    quoted = {id(sq): source(sq[2], index) for _, squares, _ in colored for sq in squares}
    (out / 'sources.svg').write_text(
        svg(
            colored,
            lambda sq: SOURCE_COLORS[part(quoted[id(sq)][0])] if quoted[id(sq)] else '#c9ced4',
            [(f'quotes {p}', c) for p, c in SOURCE_COLORS.items()] + [('not a quotation', '#c9ced4')],
        )
    )
    for name, squares, _ in colored:
        refs = [quoted[id(sq)] for sq in squares if quoted[id(sq)]]
        parts = Counter(part(r[0]) for r in refs)
        print(f'{name}: {len(refs)} of {len(squares)} squares quote the Tanakh; {dict(parts)}')
        print('  ', Counter(r[0] for r in refs).most_common(6))
    (out / 'shared.svg').write_text(
        svg(
            colored,
            lambda sq: SHARED_COLORS[days_saying(sq) - 1],
            [('only on this day', SHARED_COLORS[0])]
            + [(f'on {n} of the days', SHARED_COLORS[n - 1]) for n in range(2, len(DAYS))]
            + [('on every day', SHARED_COLORS[-1])],
        )
    )
    for name, squares, _, counts in placed:
        words = sum(len(normal(sq[2]).split()) for sq in squares)
        spread = Counter(days_saying(sq) for sq in squares)
        print(f'{name}: {len(squares)} squares, {words} words; days saying each: {sorted(spread.items())}')
        for k, n in counts.most_common(5):
            if k:
                print(f'  {n}x {k[:50]}')


if __name__ == '__main__':
    main()
