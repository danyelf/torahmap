"""How much the paragraph size (render.py's PARAGRAPH) changes where rows start.

    python3 -I experiments/liturgy/sweep.py <koren.he.json> <koren.en.json> <out-dir>

For each size, draws the weekday to <out-dir>/paragraph-<n>.svg and prints how many sentences
start a row, how many rows the day takes, and how many row starts it shares with the next size.
Size 1 is a row at every piece; 'header' is a row only at Koren's headers.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import render  # noqa: E402

SIZES = [1, 2, 3, 4, 5, 6, 8, 10, 'header']


def main():
    he = json.loads(Path(sys.argv[1]).read_text())
    en = json.loads(Path(sys.argv[2]).read_text())
    out = Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    kaddish = render.mourners_kaddish(he, en)
    name, part, services = render.DAYS[0]

    starts = {}
    for size in SIZES:
        render.ROWS, render.PARAGRAPH = ('header', 0) if size == 'header' else ('paragraph', size)
        services_said = render.day(he, en, part, services, kaddish)
        flat = [
            sq for _, sections in services_said for _, ps in sections for _, said in ps for sq in said
        ]
        starts[size] = {i for i, (_, _, new_row) in enumerate(flat) if new_row}
        squares, labels = render.place(services_said, 60)
        (out / f'paragraph-{size}.svg').write_text(
            render.svg([(f'{name}, paragraph = {size}', squares, labels)], lambda sq: '#9aa3ad', [])
        )
        print(f'{size!s:>7}: {len(starts[size]):4} row starts, width {max(x for x, *_ in squares)}')
    print()
    for a, b in zip(SIZES, SIZES[1:]):
        shared = len(starts[a] & starts[b])
        union = len(starts[a] | starts[b]) or 1
        print(f'{a!s:>7} vs {b!s:<7} {shared / union:.0%} of row starts in common')


if __name__ == '__main__':
    main()
