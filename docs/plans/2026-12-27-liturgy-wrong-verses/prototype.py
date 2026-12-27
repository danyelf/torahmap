"""Try the design's two changes on the shipped sentences: print the quotations that move, how far the
answer depends on REACH, and the agreement with Sefaria's hand-made links before and after.

    python3 -I docs/plans/2026-12-27-liturgy-wrong-verses/prototype.py [--short] [--verses file]

--short also lists every match of up to 7 words that is under 60% of its verse, for reading.
"""
import importlib.util
import json
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location('links', ROOT / 'scripts/liturgy/compare_links.py')
links = importlib.util.module_from_spec(spec)
spec.loader.exec_module(links)
build = links.build
RUN, SHIPPED = build.RUN, build.OUT
REACH = 5
NOT_QUOTED = {
    'וסמך ידיו על ראשו': None,
    'כי אתה יהוה אלהינו': None,
    'אתה הוא יהוה אלהינו': None,
    'העיר הזאת ועל כל': None,
    'מלך יושב על כסא': None,
    'יהוה אלהינו על כל': None,
    'ככתוב בתורת משה איש האלהים': None,
    'כל יושבי תבל כי': None,
    # Another verse has the same words, and is the one meant.
    'לא ינום ולא יישן': ('Psalms', '121', '4'),
    'על פי יהוה ביד משה': ('Numbers', '9', '23'),
}


def fmt(r):
    return f'{r[0]} {r[1]}:{r[2]}'


def order(r):
    return build.canon()[r[0]][0], int(r[1]), int(r[2])


def dropped(index):
    index = dict(index)
    for phrase, meant in NOT_QUOTED.items():
        w = build.skeleton(phrase)
        for i in range(len(w) - RUN + 1):
            run = tuple(w[i:i + RUN])
            assert meant is None or meant in index[run], phrase
            index[run] = [meant] if meant else []
    return index


def quoted(text, index, near=()):
    """build.quoted, with near: (whether in another paragraph, a verse quoted there), .... Returns
    [(ref, words, how many verses tied)]."""
    n = build.normal(text).split()
    found = []
    for phrase, ref in build.QUOTES.items():
        p = phrase.split()
        at = next((i for i in range(len(n) - len(p) + 1) if n[i:i + len(p)] == p), None)
        if at is not None:
            found.append((ref, set(range(at, at + len(p))), 1))
    w = build.skeleton(' '.join(n))
    words = {}
    for i in range(len(w) - RUN + 1):
        for ref in set(index.get(tuple(w[i:i + RUN]), ())):
            words.setdefault(ref, set()).update(range(i, i + RUN))
    for ref, *_ in found:
        words.pop(ref, None)
    taken = set().union(*(c for _, c, _ in found))

    def away(r):
        return min(((other, abs(int(r[2]) - int(a[2]))) for other, a in near if a[:2] == r[:2]), default=(2, 0))

    while words:
        most = max(len(c - taken) for c in words.values())
        if most < RUN:
            break
        tied = [r for r in words if len(words[r] - taken) == most]
        ref = min(tied, key=lambda r: (away(r), order(r)))
        found.append((ref, words.pop(ref) - taken, len(tied)))
        taken |= found[-1][1]
    return found


def rebuilt(index, reach):
    """Each square of each day as (day, id, its text, its quotations)."""
    for day in build.DAYS:
        structure = json.loads((SHIPPED / day / 'structure.json').read_text())
        he = json.loads((SHIPPED / day / 'texts.json').read_text())['he']
        for service in structure['services']:
            squares = [sq for c in service['sections'] for p in c['prayers'] for sq in p['squares']]
            said = [he.get(sq['id'], '') for sq in squares]
            first = [quoted(t, index) for t in said]
            sure = [[r for r, _, ties in f if ties == 1] for f in first]
            for i, (sq, t) in enumerate(zip(squares, said)):
                around = range(max(0, i - reach), min(len(said), i + reach + 1))
                near = [(squares[j]['piece'] != sq['piece'], r) for j in around if j != i for r in sure[j]]
                yield day, sq['id'], t, quoted(t, index, near)


def agreement(squares, reach_name):
    """Write the days with these quotations to a scratch folder and count compare_links' kinds."""
    by = {(d, i): (t, q) for d, i, t, q in squares}
    total = Counter()
    with tempfile.TemporaryDirectory() as tmp:
        build.OUT = Path(tmp)
        for day in build.DAYS:
            (build.OUT / day).mkdir()
            structure = json.loads((SHIPPED / day / 'structure.json').read_text())
            for sq in links.squares(structure):
                sq.pop('sources', None)
                t, q = by[day, sq['id']]
                if q:
                    sq['sources'] = [{'ref': fmt(r)} for r, *_ in q]
            (build.OUT / day / 'structure.json').write_text(json.dumps(structure))
            (build.OUT / day / 'texts.json').write_text((SHIPPED / day / 'texts.json').read_text())
            total += links.compare(day, SEG, LINKS, TANAKH, TANAKH.expand, links.SHARED)[0]
    print(reach_name, {k: total[k] for k in ('agree', 'same chapter', 'parallel verse', 'disagree', 'only ours', 'only Sefaria')})


links.fetch()
TANAKH, SEG = links.Tanakh(), links.Segments()
LINKS = links.segment_links(TANAKH)
index = build.tanakh_index()
less = dropped(index)
old = list(rebuilt(index, 0))
shipped = [s['ref'] for day in build.DAYS for sq in links.squares(json.loads((SHIPPED / day / 'structure.json').read_text())) for s in sq.get('sources', [])]
assert shipped == [fmt(r) for *_, q in old for r, *_ in q], 'the copy of quoted() differs from the shipped data'
new = list(rebuilt(less, REACH))

print('# Moves')
moves = Counter()
for (_, _, t, a), (*_, b) in zip(old, new):
    was, now = {r for r, *_ in a}, {r for r, *_ in b}
    if was != now:
        moves[', '.join(sorted(map(fmt, was - now))) or '-', ', '.join(sorted(map(fmt, now - was))) or '-', build.normal(t)[:60]] += 1
for (a, b, t), n in sorted(moves.items()):
    print(f'{n}x {a} -> {b} | {t}')
print(f'{sum(moves.values())} sentences, {len(moves)} distinct')
verses = lambda squares: {r for *_, q in squares for r, *_ in q}
print(f'verses named: {len(verses(old))} -> {len(verses(new))}')
print('lost', sorted(map(fmt, verses(old) - verses(new))))
print('gained', sorted(map(fmt, verses(new) - verses(old))))

print('\n# Reach: sentences that differ from REACH =', REACH)
for reach in (1, 2, 3, 4, 5, 6, 8, 10, 15):
    diff = Counter()
    for (_, _, t, a), (*_, b) in zip(new, rebuilt(less, reach)):
        if [r for r, *_ in a] != [r for r, *_ in b]:
            diff[build.normal(t)[:50], fmt(a[0][0]), fmt(b[0][0])] += 1
    print(reach, sum(diff.values()), dict(diff))

print("\n# Against Sefaria's links")
agreement(old, 'before')
agreement(new, 'after')

if '--short' in sys.argv:
    texts = json.loads((build.TANAKH / 'all-texts.json').read_text())
    at = defaultdict(list)
    for _, _, t, q in new:
        n = build.normal(t).split()
        for r, covered, _ in q:
            at[r, ' '.join(n[k] for k in sorted(covered))].append(t)
    print('\n# Short matches')
    for (r, words), said in sorted(at.items(), key=lambda x: order(x[0][0])):
        k = len(words.split())
        if k <= 7 and k < 0.6 * len(build.normal(build.KETIV.sub(' ', texts[r[0]][r[1]][r[2]]['he'])).split()):
            print(f'{fmt(r)} | {words} | {len(said)}x | {build.normal(said[0])[:150]}')

if '--verses' in sys.argv:
    # verses.json with the new quotations, for the design's picture.
    by, counted = {(d, i): (t, q) for d, i, t, q in new}, {}
    for day in build.DAYS:
        structure = json.loads((SHIPPED / day / 'structure.json').read_text())
        for sq in links.squares(structure):
            sq.pop('sources', None)
            t, q = by[day, sq['id']]
            if q:
                sq['sources'] = [{'ref': fmt(r), 'words': build.stretches(t, c)} for r, c, _ in q]
        counted[day] = build.quotings(structure, json.loads((SHIPPED / day / 'texts.json').read_text())['he'])
    build.write(Path(sys.argv[sys.argv.index('--verses') + 1]), build.verses_data(counted))
