"""Draw days of the Koren siddur as maps of squares, one per sentence.

    python3 -I experiments/liturgy/render.py <koren.he.json> <koren.en.json> <out-dir> \
        [paragraph|piece|header] [sentences]

Each day runs evening to afternoon, one band of services per day, a weekday above Shabbat.
Writes repeats.svg (how often the day says a sentence) and shared.svg (whether the other day
says it too). The English edition is read alongside the Hebrew, piece for piece: it names each
prayer and carries the rubrics.
"""

import json
import re
import sys
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path

DAYS = [
    (
        'Weekday (Monday)',
        'Weekdays',
        [
            ("Ma'ariv", ["Ma'ariv for Weekdays"]),
            (
                'Shacharit',
                [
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
                ],
            ),
            ('Minha', ['Minha for Weekdays']),
        ],
    ),
    (
        'Shabbat',
        'Shabbat',
        [
            ('Friday night', ['Kabbalat Shabbat', "Ma'ariv for Shabbat and Yom Tov"]),
            (
                'Shacharit',
                [
                    'Shaharit for Shabbat and Yom Tov',
                    'Pesukei DeZimra',
                    'Nishmat',
                    'Blessings of the Shema',
                    'The Amida for Shabbat',
                    'Reading of the Torah',
                    'Prayer for the Welfare of the Government',
                    'Prayer for the State of Israel',
                    "Prayer for Israel's Defense Forces",
                ],
            ),
            ('Musaf', ['Musaf for Shabbat']),
            ('Minha', ['Minha for Shabbat and Yom Tov']),
            ("Motza'ei Shabbat", ["Ma'ariv for Motza'ei Shabbat", 'Havdala at Home']),
        ],
    ),
]
# Where a prayer starts a new row: at each of Koren's pieces ('piece'), at a piece of at least
# PARAGRAPH sentences or the one after it ('paragraph'), or only at Koren's headers ('header').
ROWS = 'paragraph'
PARAGRAPH = 4
# The Torah reading is not in the siddur: a solid block of this many rows stands in for it.
READING = re.compile(r'^After the reading, the oleh says')
READING_ROWS = {'Reading of the Torah': 2, 'Minha for Shabbat and Yom Tov': 1}
OTHER_WEEKDAYS = ('Sunday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')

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
MARKS = re.compile(r'[\u0591-\u05c7\u25b8\u25be\u25c2]')
NOT_LETTER = re.compile(r'[^\u05d0-\u05ea ]+')
KADDISH_REFERENCE = re.compile(r"^Mourner[’']s Kaddish \(\s*(page \d+|(on )?previous page)\)$")
MOURNERS_KADDISH = "Mourner's Kaddish"


def normal(text):
    return ' '.join(NOT_LETTER.sub(' ', MARKS.sub('', text.replace('\u05be', ' '))).split())


def sentences(piece):
    text = TAG.sub(' ', INSTRUCTION.sub(' ', piece.replace('<br>', ' ')))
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


def prayers(he_pieces, en_pieces, kaddish, section=''):
    """A section's prayers under Koren's headers: [(name, [(text, sometimes, new_row)])].

    Keeps only Monday's daily psalm, and writes out the Mourner's Kaddish where the book only
    points to it.
    """
    out, skipping, previous = [('', [])], False, 0
    for he, en in aligned(he_pieces, en_pieces):
        r = rubric(en) if not normal(he) else None
        kaddish_here = bool(r and KADDISH_REFERENCE.match(r))
        if r and r.split(':')[0] in OTHER_WEEKDAYS:
            skipping = True
        if skipping:
            skipping = not kaddish_here
            continue
        if kaddish_here:
            out += [(MOURNERS_KADDISH, list(kaddish)), ('', [])]
        elif r and READING.match(r) and section in READING_ROWS:
            out += [('Torah reading', [('', False, False)] * WIDTH * READING_ROWS[section]), ('', [])]
        elif is_header(he):
            m = HEADER.search(en)
            out.append((title(TAG.sub('', m.group(1)) if m else TAG.sub('', he)), []))
        else:
            sometimes = he.lstrip().startswith('<small>')
            said = list(sentences(he))
            new_row = ROWS == 'piece' or (
                ROWS == 'paragraph' and max(len(said), previous) >= PARAGRAPH
            )
            out[-1][1].extend((s, sometimes, new_row and i == 0) for i, s in enumerate(said))
            previous = len(said)
    return [p for p in out if p[1]]


def mourners_kaddish(he, en):
    for section, pieces in he['text']['Weekdays'].items():
        for name, said in prayers(pieces, en['text']['Weekdays'][section], []):
            if name == 'קדיש יתום' or name.lower().replace('’', "'") == MOURNERS_KADDISH.lower():
                return said
    raise SystemExit("no Mourner's Kaddish printed")


def day(he, en, part, services, kaddish):
    return [
        (
            service,
            [(s, prayers(he['text'][part][s], en['text'][part][s], kaddish, s)) for s in sections],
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


def key(text):
    """A sentence's text for matching, or None when it is too short to count as a repeat."""
    k = normal(text)
    return k if len(k.split()) >= 3 else None


def main():
    global ROWS, PARAGRAPH
    ROWS = sys.argv[4] if len(sys.argv) > 4 else ROWS
    PARAGRAPH = int(sys.argv[5]) if len(sys.argv) > 5 else PARAGRAPH
    he = json.loads(Path(sys.argv[1]).read_text())
    en = json.loads(Path(sys.argv[2]).read_text())
    out = Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    kaddish = mourners_kaddish(he, en)

    placed, top = [], 60
    for name, part, services in DAYS:
        squares, labels = place(day(he, en, part, services, kaddish), top)
        counts = Counter(key(sq[2]) for sq in squares)
        placed.append((name, squares, labels, counts))
        top = max(y for _, y, *_ in squares) + DAY_GAP + 40

    said_in = [set(c) for *_, c in placed]
    colored = [(name, squares, labels) for name, squares, labels, _ in placed]

    def repeats(counts):
        def color(sq):
            k = key(sq[2])
            return REPEAT_COLORS[min(counts[k] if k else 1, 5) - 1]

        return color

    def both(sq):
        k = key(sq[2])
        return k is not None and all(k in s for s in said_in)

    by_day = {id(sq): repeats(c) for _, squares, _, c in placed for sq in squares}
    (out / 'repeats.svg').write_text(
        svg(
            colored,
            lambda sq: by_day[id(sq)](sq),
            [
                ('said once that day', REPEAT_COLORS[0]),
                ('twice', REPEAT_COLORS[1]),
                ('3 times', REPEAT_COLORS[2]),
                ('4 times', REPEAT_COLORS[3]),
                ('5 or more', REPEAT_COLORS[4]),
            ],
        )
    )
    (out / 'shared.svg').write_text(
        svg(
            colored,
            lambda sq: '#1b9e77' if both(sq) else '#c9ced4',
            [('said on both days', '#1b9e77'), ('only on this day', '#c9ced4')],
        )
    )
    for name, squares, _, counts in placed:
        words = sum(len(normal(sq[2]).split()) for sq in squares)
        shared = sum(1 for sq in squares if both(sq))
        print(f'{name}: {len(squares)} squares, {words} words, {shared} also said the other day')
        for k, n in counts.most_common(7):
            if k:
                print(f'  {n}x {k[:50]}')


if __name__ == '__main__':
    main()
