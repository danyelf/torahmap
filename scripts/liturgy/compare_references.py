"""Compare the verses the liturgy map names with the verses References counts under Liturgy.

    python3 -I scripts/liturgy/compare_references.py [commentary-data-dir]

<commentary-data-dir> (default data/overlays/commentary, filled by
scripts/overlays/commentary/refresh.sh) holds Sefaria's links export and library index.

Prints how many verses the map names that References does not count, how many of them each longer
limit on a liturgy link's range would add, and the verses still missing at LIMIT.
"""

import csv
import importlib.util
import json
import re
import sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).parents[2]


def module(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


build = module(REPO / 'scripts/liturgy/build.py')
links = module(REPO / 'scripts/overlays/commentary/process_sefaria_links.py')
SHORT = links.MAX_RANGE_VERSES
LIMIT = 40
LIMITS = (10, 15, 20, 21, 25, 30, LIMIT, 50, 60, 80, 200)


def named():
    """The verses the liturgy map names, as (book, chapter, verse)."""
    out = set()
    for day in build.DAYS:
        text = (build.OUT / day / 'structure.json').read_text()
        for book, chapter, verse in re.findall(r'"ref": ?"([^"]+) (\d+):(\d+)"', text):
            out.add((book, int(chapter), int(verse)))
    return out


def liturgy_citations():
    """What each distinct link from a liturgy text cites, as Sefaria writes it."""
    index, seen, out = links.shelves(), set(), []
    for path in sorted((links.COMMENTARY_DATA / 'sefaria-links').glob('links*.csv')):
        with path.open(encoding='utf-8', newline='') as f:
            rows = csv.reader(f)
            next(rows)
            for row in rows:
                pair = frozenset(row[:2])
                if len(row) < 7 or pair in seen:
                    continue
                seen.add(pair)
                for cited, work, shelf in ((row[1], row[3], row[5]), (row[0], row[4], row[6])):
                    if cited.startswith(links.TANAKH_BOOKS) and links.resolve_shelf(work, shelf, index) == 'Liturgy':
                        out.append(cited)
    return out


def verses(citation):
    """The verses a citation covers, of any length, or of a whole psalm."""
    psalm = re.fullmatch(r'Psalms (\d+)', citation)
    if psalm:
        chapter = int(psalm[1])
        return [('Psalms', chapter, v + 1) for v in range(links.chapter_lengths()['Psalms'][chapter - 1])]
    return links.parse_verse_refs(citation)


def main():
    if len(sys.argv) > 1:
        links.COMMENTARY_DATA = Path(sys.argv[1])
    links.MAX_RANGE_VERSES = 10**6
    ours = named()
    cited = [(c, verses(c)) for c in liturgy_citations()]

    def counted(limit, psalms=True):
        out = Counter()
        for citation, covers in cited:
            whole = ':' not in citation
            if psalms if whole else len(covers) <= limit:
                out.update(covers)
        return out

    now = counted(SHORT, psalms=False)
    print(f'The map names {len(ours)} verses; References counts {len(now)}.')
    print(f'Named and not counted: {len(ours - set(now))}. Counted and not named: {len(set(now) - ours)}.\n')
    print('With whole psalms, and ranges up to: verses counted, named and not counted')
    for limit in LIMITS:
        then = set(counted(limit))
        print(f'  {limit:>3}: {len(then):>5} {len(ours - then):>4}')
    print(f'\nStill not counted at {LIMIT}:')
    left = ours - set(counted(LIMIT))
    for book, chapter, verse in sorted(left, key=lambda r: (build.canon()[r[0]][0], *r[1:])):
        print(f'  {book} {chapter}:{verse}')


if __name__ == '__main__':
    main()
