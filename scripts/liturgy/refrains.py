"""Short sentences a section says three or more times, each a piece of its own (the refrains of
its piyutim, or a litany's response) or each opening a piece (a piyut's opening words). Reads the
built data; prints each with its count.

    python3 -I scripts/liturgy/refrains.py
"""

import json
import re
from collections import Counter
from pathlib import Path

DATA = Path(__file__).parents[2] / 'public/data/liturgy'
MARKS = re.compile(r'[^\u05d0-\u05ea ]')
REFRAIN = 6


def plain(he):
    return ' '.join(MARKS.sub('', he).split())


for day in ('weekday', 'shabbat', 'yom-tov', 'rosh-hashanah', 'yom-kippur'):
    structure = json.loads((DATA / day / 'structure.json').read_text())
    he = json.loads((DATA / day / 'texts.json').read_text())['he']
    for service in structure['services']:
        for section in service['sections']:
            squares = [sq for p in section['prayers'] for sq in p['squares'] if not sq.get('reading')]
            per_piece = Counter(sq['piece'] for sq in squares)
            alone = [sq for sq in squares if per_piece[sq['piece']] == 1]
            first = [sq for i, sq in enumerate(squares) if per_piece[sq['piece']] > 1
                     and (i == 0 or squares[i - 1]['piece'] != sq['piece'])]
            for kind, found in (('alone', alone), ('opens', first)):
                said = Counter(plain(he[sq['id']]) for sq in found)
                for text, n in said.items():
                    if n >= 3 and len(text.split()) <= REFRAIN:
                        name = section['name'][:34]
                        print(f'{day:14} {service["slug"]:12} {name:34} {kind:5} {n:3}x  {text}')
