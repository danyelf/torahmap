"""Draw a weekday of the Koren siddur as a map of squares, one per sentence.

    python3 -I experiments/liturgy/render.py <koren.he.json> <out-dir>

Writes kinds.svg (said every day, or only sometimes) and repeats.svg (how often the day says
the same sentence). The day runs evening to afternoon: Ma'ariv, Shacharit, Minha. Each of
Koren's sections is a column; each prayer (a bold header in Koren) starts a new row.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

DAY = [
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
            'Reading of the Torah',
            'Conclusion of the Service',
            'The Daily Psalm',
            'Readings after the Service',
        ],
    ),
    ('Minha', ['Minha for Weekdays']),
]

S, GAP = 6, 1
STEP = S + GAP
WIDTH = 12
HEIGHT = 48
COLUMN_GAP = 14 * STEP
SERVICE_GAP = 22 * STEP
TOP = 30

AMIDAH_BLESSINGS = {
    'אבות',
    'גבורות',
    'קדושה',
    'קדושת השם',
    'דעת',
    'תשובה',
    'סליחה',
    'גאולה',
    'רפואה',
    'ברכת השנים',
    'קבוץ גלויות',
    'השבת המשפט',
    'ברכת המינים',
    'על הצדיקים',
    'בניין ירושלים',
    'מלכות בית דוד',
    'שומע תפילה',
    'עבודה',
    'הודאה',
    'ברכת שלום',
}
HEADER = re.compile(r'^<b>([^<]*)</b>$')
INSTRUCTION = re.compile(r'<i class="instruction">.*?</i>')
TAG = re.compile(r'<[^>]+>')
SENTENCE_END = re.compile(r'[\u05c3.:]')
MARKS = re.compile(r'[\u0591-\u05c7\u25b8\u25be\u25c2]')
NOT_LETTER = re.compile(r'[^\u05d0-\u05ea ]+')


def normal(text):
    return ' '.join(NOT_LETTER.sub(' ', MARKS.sub('', text.replace('\u05be', ' '))).split())


def sentences(piece):
    text = TAG.sub(' ', INSTRUCTION.sub(' ', piece.replace('<br>', ' ')))
    for s in SENTENCE_END.split(text):
        if normal(s):
            yield s.strip()


def prayers(pieces):
    """Group a section's pieces under Koren's bold headers: [(name, [(text, sometimes)])]."""
    out = [('', [])]
    for piece in pieces:
        m = HEADER.match(piece.strip())
        if m:
            out.append((m.group(1), []))
            continue
        sometimes = piece.lstrip().startswith('<small>')
        out[-1][1].extend((s, sometimes) for s in sentences(piece))
    return [p for p in out if p[1]]


def day(koren):
    weekdays = koren['text']['Weekdays']
    return [
        (service, [(name, prayers(weekdays[name])) for name in sections]) for service, sections in DAY
    ]


def place(services):
    """Each sentence's square: [(x, y, text, sometimes, service, section, prayer)].

    A service flows down columns of at most HEIGHT rows, breaking only between prayers; a
    section starts after a one-row gap, with its name beside it.
    """
    squares, labels, x = [], [], 0
    for service, sections in services:
        labels.append((x, 14, service, True))
        row = 0
        for section, ps in sections:
            if row:
                row += 1
            for n, (prayer, said) in enumerate(ps):
                rows = -(-len(said) // WIDTH)
                if row and row + rows > HEIGHT:
                    x += WIDTH * STEP + COLUMN_GAP
                    row = 0
                if n == 0 and len(sections) > 1:
                    labels.append((x, TOP + row * STEP, section, False))
                elif len(sections) == 1 and prayer and prayer not in AMIDAH_BLESSINGS:
                    labels.append((x, TOP + row * STEP, prayer, False))
                for i, (text, sometimes) in enumerate(said):
                    squares.append(
                        (
                            x + (i % WIDTH) * STEP,
                            TOP + (row + i // WIDTH) * STEP,
                            text,
                            sometimes,
                            service,
                            section,
                            prayer,
                        )
                    )
                row += rows
        x += WIDTH * STEP + SERVICE_GAP
    return squares, labels


REPEAT_COLORS = ['#c9ced4', '#e6c229', '#e8833a', '#c2257a', '#5b2a86']


def repeat_color(n):
    return REPEAT_COLORS[min(n, len(REPEAT_COLORS)) - 1]


def svg(squares, columns, color, legend):
    w = max(x for x, *_ in squares) + 40
    h = max(y for _, y, *_ in squares) + 40
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'font-family="Helvetica" font-size="9"><rect width="100%" height="100%" fill="white"/>'
    ]
    for x, y, label, big in columns:
        if big:
            out.append(f'<text x="{x}" y="{y}" font-size="14" font-weight="bold">{label}</text>')
        else:
            lx = x + WIDTH * STEP + 3
            out.append(f'<text x="{lx}" y="{y + 7}" font-size="7" fill="#555">{label}</text>')
    for sq in squares:
        x, y, text = sq[:3]
        out.append(
            f'<rect x="{x}" y="{y}" width="{S}" height="{S}" fill="{color(sq)}">'
            f'<title>{sq[6]}: {text}</title></rect>'
        )
    for i, (label, c) in enumerate(legend):
        lx = i * 170
        out.append(f'<rect x="{lx}" y="{h - 22}" width="8" height="8" fill="{c}"/>')
        out.append(f'<text x="{lx + 12}" y="{h - 15}">{label}</text>')
    out.append('</svg>')
    return '\n'.join(out)


def main():
    koren = json.loads(Path(sys.argv[1]).read_text())
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    squares, columns = place(day(koren))
    counts = Counter(normal(sq[2]) for sq in squares)

    def times(sq):
        key = normal(sq[2])
        return 1 if len(key.split()) < 3 else counts[key]

    (out / 'kinds.svg').write_text(
        svg(
            squares,
            columns,
            lambda sq: '#e8833a' if sq[3] else '#9aa3ad',
            [('every weekday', '#9aa3ad'), ('only sometimes (small type)', '#e8833a')],
        )
    )
    (out / 'repeats.svg').write_text(
        svg(
            squares,
            columns,
            lambda sq: repeat_color(times(sq)),
            [
                ('said once', REPEAT_COLORS[0]),
                ('twice', REPEAT_COLORS[1]),
                ('3 times', REPEAT_COLORS[2]),
                ('4 times', REPEAT_COLORS[3]),
                ('5 or more', REPEAT_COLORS[4]),
            ],
        )
    )
    lengths = sorted(len(normal(sq[2]).split()) for sq in squares)
    print(
        f'{len(squares)} squares, words per square: median {lengths[len(lengths) // 2]}, '
        f'p90 {lengths[len(lengths) * 9 // 10]}, max {lengths[-1]}'
    )
    for key, n in counts.most_common(12):
        print(n, key[:60])


if __name__ == '__main__':
    main()
