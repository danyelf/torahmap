"""Compare the quotes build.py detects with the Tanakh links Sefaria made by hand for its Ashkenaz
siddur and machzorim.

    python3 -I scripts/liturgy/compare_links.py [report.md] [--examples N]

Needs, under ~/data/torahmap/liturgy/ (fetched when missing):
  raw/siddur-ashkenaz.he.json                      (json/Liturgy/Siddur/Siddur Ashkenaz/Hebrew/merged.json)
  ashkenaz/Machzor-{Rosh-Hashanah,Yom-Kippur}-Ashkenaz.he.json
                                                   (json/Liturgy/High Holidays/<title>/Hebrew/merged.json)
  links/ashkenaz-links.csv                         (rows of the bucket's links/links*.csv with a
                                                   Siddur/Machzor Ashkenaz side and a Tanakh side)

Koren sentences are aligned to the Ashkenaz segments (list entries) that hold their words, by
3-word runs of the skeleton; see Segments.align.
A Sefaria link to a segment belongs to a sentence when the linked verse and the sentence share a
run of at least SHARED words (the whole verse, when it is shorter).
"""

import csv
import importlib.util
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('build', HERE / 'build.py')
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)
normal, skeleton = build.normal, build.skeleton

DATA = Path.home() / 'data/torahmap/liturgy'
BUCKET = 'https://storage.googleapis.com/sefaria-export'
LINKS = DATA / 'links/ashkenaz-links.csv'
BOOKS = {
    'Siddur Ashkenaz': DATA / 'raw/siddur-ashkenaz.he.json',
    'Machzor Rosh Hashanah Ashkenaz Linear': DATA / 'ashkenaz/Machzor-Rosh-Hashanah-Ashkenaz-Linear.he.json',
    'Machzor Yom Kippur Ashkenaz Linear': DATA / 'ashkenaz/Machzor-Yom-Kippur-Ashkenaz-Linear.he.json',
}
# The text each day is looked for in first; the siddur is the fallback for the machzorim.
DAYS = {
    'weekday': ['Siddur Ashkenaz'],
    'shabbat': ['Siddur Ashkenaz'],
    'yom-tov': ['Siddur Ashkenaz'],
    'rosh-hashanah': ['Machzor Rosh Hashanah Ashkenaz Linear', 'Siddur Ashkenaz'],
    'yom-kippur': ['Machzor Yom Kippur Ashkenaz Linear', 'Siddur Ashkenaz'],
}
GRAM = 3
INSIDE = 0.8
ALIGNED = 0.8  # of a sentence's runs in one segment
HELD = 0.7  # of its runs in all the segments taken
SHARED = 3  # the strict pass uses RUN, the detector's own
MAX_SHORT_CANDIDATES = 3


def fetch():
    """Fetch what is missing."""
    for title, path in BOOKS.items():
        if path.exists() or title == 'Siddur Ashkenaz':
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        name = title.replace('Machzor ', 'Machzor%20', 1).replace(' ', '%20')
        url = f'{BUCKET}/json/Liturgy/High%20Holidays/{urllib.parse.quote(title)}/Hebrew/merged.json'
        path.write_bytes(urllib.request.urlopen(url).read())
    if LINKS.exists():
        return
    prefixes = tuple(BOOKS)
    LINKS.parent.mkdir(parents=True, exist_ok=True)
    with LINKS.open('w', newline='') as out:
        w = csv.writer(out)
        for i in range(18):
            r = urllib.request.urlopen(f'{BUCKET}/links/links{i}.csv')
            rows = csv.reader(io.TextIOWrapper(r, encoding='utf-8', newline=''))
            header = next(rows)
            if i == 0:
                w.writerow(header)
            for row in rows:
                if len(row) < 7:
                    continue
                for a, b, ta, tb, ca, cb in (
                    (row[0], row[1], row[3], row[4], row[5], row[6]),
                    (row[1], row[0], row[4], row[3], row[6], row[5]),
                ):
                    if ta.startswith(prefixes) and cb == 'Tanakh':
                        w.writerow([a, b, row[2], ta, tb, ca, cb])
                        break


def flatten(title, node, path, out):
    """{ref: Hebrew} for every entry of a book's text, named as Sefaria names a segment."""
    if isinstance(node, dict):
        for k, v in node.items():
            flatten(title, v, path + [k], out)
    elif isinstance(node, list):
        for i, v in enumerate(node, 1):
            if isinstance(v, list):
                flatten(title, v, path + [str(i)], out)  # a deeper level: its key is the index
            elif isinstance(v, str):
                out[f'{", ".join([title] + path)} {i}'] = v
    return out


def words(text):
    return skeleton(normal(text))


def verse_words(he):
    return skeleton(build.HALLELUYAH.sub('הללויה', normal(build.KETIV.sub(' ', he))))


class Tanakh:
    def __init__(self):
        raw = json.loads((build.TANAKH / 'all-texts.json').read_text())
        self.order = []  # (book, ch, v) in reading order
        self.words = {}
        for book, chapters in raw.items():
            for ch, verses in chapters.items():
                for v, verse in verses.items():
                    self.order.append((book, ch, v))
                    self.words[(book, ch, v)] = verse_words(verse['he'])
        self.at = {r: i for i, r in enumerate(self.order)}
        self.books = {b for b, _, _ in self.order}

    def expand(self, ref):
        """The verses a Sefaria ref names, as a list; [] when it cannot be read."""
        m = re.fullmatch(r'(.+?) (\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?', ref)
        if not m or m[1] not in self.books:
            return []
        book, c1, v1, a, b = m.groups()
        if v1 is None:  # a whole chapter, or chapters
            c2 = a or c1
            return [r for r in self.order if r[0] == book and int(c1) <= int(r[1]) <= int(c2)]
        if a is None:
            c2, v2 = c1, v1
        elif b is None:
            c2, v2 = c1, a
        else:
            c2, v2 = a, b
        start, end = self.at.get((book, c1, v1)), self.at.get((book, c2, v2))
        if start is None or end is None or end < start or end - start > 400:
            return []
        return self.order[start : end + 1]


def shared_run(a, b):
    """The length of the longest run of words a and b have in common."""
    best = 0
    where = defaultdict(list)
    for i, w in enumerate(b):
        where[w].append(i)
    prev = {}
    for w in a:
        cur = {}
        for j in where.get(w, ()):
            cur[j] = prev.get(j - 1, 0) + 1
            best = max(best, cur[j])
        prev = cur
    return best


def grams(w, n=GRAM):
    return [tuple(w[i : i + n]) for i in range(len(w) - n + 1)]


class Segments:
    def __init__(self):
        self.text = {}  # ref -> skeleton words
        self.by_gram = defaultdict(set)
        self.by_word = defaultdict(set)
        self.book = {}
        self.grams = {}
        for title, path in BOOKS.items():
            for ref, he in flatten(title, json.loads(path.read_text())['text'], [], {}).items():
                w = words(re.sub(r'<[^>]+>', ' ', he))
                if not w:
                    continue
                self.text[ref] = w
                self.book[ref] = title
                self.grams[ref] = set(grams(w)) or {tuple(w)}
                for g in self.grams[ref]:
                    self.by_gram[g].add(ref)
                for x in set(w):
                    self.by_word[x].add(ref)

    def align(self, sentence, books):
        """The segment refs holding a sentence, from the first of books that has any, or (); and
        how: 'run' (3 words or more), 'short' or 'tiny'. A segment holds a sentence when most of
        the segment's runs are in the sentence (a line of a verse) or most of the sentence's runs
        are in the segment (a paragraph); the segments must together hold HELD of the sentence."""
        w = words(sentence)
        if len(w) < 2:
            return (), 'tiny'
        if len(w) >= GRAM:
            mine = set(grams(w))
            score = Counter()
            for x in mine:
                score.update(self.by_gram.get(x, ()))
            for book in books:
                took = [
                    r
                    for r, n in score.items()
                    if self.book[r] == book and (n / len(self.grams[r]) >= INSIDE or n / len(mine) >= ALIGNED)
                ]
                if took:
                    held = set().union(*(self.grams[r] for r in took)) & mine
                    if len(held) / len(mine) >= HELD:
                        return tuple(sorted(took)), 'run'
            return (), 'run'
        pool = set.intersection(*(self.by_word.get(x, set()) for x in w))
        hits = [r for r in pool if any(self.text[r][i : i + len(w)] == w for i in range(len(self.text[r]) - len(w) + 1))]
        for book in books:
            cand = sorted(r for r in hits if self.book[r] == book)
            if cand:
                return (tuple(cand), 'short') if len(cand) <= MAX_SHORT_CANDIDATES else ((), 'short')
        return (), 'short'


def segment_links(tanakh):
    """{segment ref: set of Tanakh refs as Sefaria wrote them}. The machzorim are the Linear texts:
    Sefaria numbers the paragraph editions' links by the Linear lines."""
    out = defaultdict(set)
    unreadable = Counter()
    for row in csv.DictReader(LINKS.open()):
        cit = row['Citation 1']
        m = re.fullmatch(r'(.+?) (\d+)(?:-(\d+))?', cit)
        if not m:
            unreadable['segment'] += 1
            continue
        if not any(m[1].startswith(t) for t in BOOKS):
            continue
        for i in range(int(m[2]), int(m[3] or m[2]) + 1):
            out[f'{m[1]} {i}'].add(row['Citation 2'])
    return out


def squares(structure):
    for s in structure['services']:
        for sec in s['sections']:
            for p in sec['prayers']:
                yield from p['squares']


def fmt(r):
    return f'{r[0]} {r[1]}:{r[2]}'


def compare(day, seg, links, tanakh, expanded, shared):
    structure = json.loads((build.OUT / day / 'structure.json').read_text())
    he = json.loads((build.OUT / day / 'texts.json').read_text())['he']
    books = DAYS[day]
    result = Counter()
    rows = []
    for sq in squares(structure):
        text = he.get(sq['id'])
        if not text:
            continue
        result['sentences'] += 1
        refs, how = seg.align(text, books)
        if not refs:
            result[f'unaligned {how}'] += 1
            continue
        result['aligned'] += 1
        result['aligned ' + how] += 1
        w = words(text)
        mine = None
        if 'sources' in sq:
            b, c, v = re.fullmatch(r'(.+) (\d+):(\d+)', sq['sources'][0]['ref']).groups()
            mine = (b, c, v)
        found = {}
        linked = False
        for r in refs:
            for cit in links.get(r, ()):
                linked = True
                for vr in expanded(cit):
                    n = shared_run(w, tanakh.words[vr])
                    if n >= min(shared, len(tanakh.words[vr])):
                        found[vr] = max(found.get(vr, 0), n)
        theirs = sorted(found, key=lambda r: (-found[r], tanakh.at[r]))
        if mine and mine in found:
            kind = 'agree'
        elif mine and any(t[:2] == mine[:2] for t in theirs):
            kind = 'same chapter'
        elif mine and any(shared_run(tanakh.words[mine], tanakh.words[t]) >= build.RUN for t in theirs):
            kind = 'parallel verse'  # the same words in another book: Psalms 96 and I Chronicles 16
        elif mine and theirs:
            kind = 'disagree'
        elif theirs:
            kind = 'only Sefaria'
        elif mine:
            kind = 'only ours'
        else:
            kind = 'neither'
        result[kind] += 1
        if kind == 'only ours' and linked:
            result['only ours, segment linked elsewhere'] += 1
        rows.append(
            dict(day=day, id=sq['id'], kind=kind, he=text, mine=fmt(mine) if mine else None,
                 theirs=[f'{fmt(t)} ({found[t]}w)' for t in theirs[:4]], segment=refs[0],
                 nwords=len(w), linked=linked)
        )
    return result, rows


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    n_examples = int(sys.argv[sys.argv.index('--examples') + 1]) if '--examples' in sys.argv else 10
    report = Path(args[0] if args and not args[0].isdigit() else '/dev/stdout')
    fetch()
    tanakh = Tanakh()
    seg = Segments()
    links = segment_links(tanakh)
    cache = {}

    def expanded(cit):
        if cit not in cache:
            cache[cit] = tanakh.expand(cit)
        return cache[cit]

    unresolved = [r for r in links if r not in seg.text]
    kinds = ['agree', 'same chapter', 'parallel verse', 'disagree', 'only Sefaria', 'only ours', 'neither']
    out = ['# Koren quote detection against Sefaria Ashkenaz links\n']
    out.append(
        f'Segments: {len(seg.text)}; linked segments: {len(links)} ({len(unresolved)} of them not in the '
        f'text files).\n'
    )
    for shared in (SHARED, build.RUN):
        totals, allrows = {}, []
        for day in DAYS:
            totals[day], rows = compare(day, seg, links, tanakh, expanded, shared)
            allrows += rows
        out.append(f'\n## A Sefaria link counts when sentence and verse share {shared}+ words in a row\n')
        out.append('| day | sentences | aligned | aligned % | ' + ' | '.join(kinds) + ' |')
        out.append('|' + '---|' * (4 + len(kinds)))
        tot = Counter()
        for day, t in [*totals.items(), ('all', None)]:
            if t is None:
                for x in totals.values():
                    tot.update(x)
                t = tot
            out.append(
                f'| {day} | {t["sentences"]} | {t["aligned"]} | {100 * t["aligned"] / t["sentences"]:.0f}% | '
                + ' | '.join(str(t[k]) for k in kinds)
                + ' |'
            )
        out.append(
            '\nUnaligned: ' + ', '.join(f'{k} {v}' for k, v in sorted(tot.items()) if k.startswith('unaligned'))
            + f'. Aligned by short match: {tot["aligned short"]}. Only-ours sentences whose segment has '
            f'Sefaria links to other verses: {tot["only ours, segment linked elsewhere"]}.\n'
        )
        if shared == build.RUN:
            break
        loose = allrows
        for day in DAYS:
            mine = [r for r in allrows if r['day'] == day]
            unlinked = sum(1 for r in mine if r['kind'] == 'only ours' and not r['linked'])
            out.append(
                f'- {day}: only-ours sentences whose segment has no Sefaria link at all: {unlinked} of '
                f'{sum(1 for r in mine if r["kind"] == "only ours")}'
            )
    out.insert(
        2,
        f'Link citations that expand to no verse: {sum(1 for c in cache if not cache[c])} of {len(cache)}.\n',
    )
    for kind in ('only Sefaria', 'only ours', 'disagree', 'parallel verse', 'same chapter'):
        rows = [r for r in loose if r['kind'] == kind]
        out.append(f'\n## {kind} ({len(rows)}), every {max(1, len(rows) // n_examples)}th\n')
        for r in rows[:: max(1, len(rows) // n_examples)][:n_examples]:
            out.append(
                f'- {r["day"]} {r["id"]} ({r["nwords"]}w): {r["he"]}\n  ours: {r["mine"]}; '
                f'Sefaria: {", ".join(r["theirs"]) or "-"}; segment: {r["segment"]}; '
                f'segment linked: {r["linked"]}'
            )
    report.write_text('\n'.join(out) + '\n')


if __name__ == '__main__':
    main()
