"""What References' Talmud count is made of, and how far it agrees with the Talmud map's citations.

    uv run --no-project python docs/plans/2026-12-27-talmud-verse-links/sefaria_links.py <checkout with the links export>
"""

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts/overlays/commentary"))
import process_sefaria_links as p  # noqa: E402

EXPORT = Path(sys.argv[1]) / "data/overlays/commentary"
p.COMMENTARY_DATA = EXPORT
csv.field_size_limit(10**9)

structure = json.loads((ROOT / "public/data/talmud/structure.json").read_text())
segments = {}
order = {}
for t in structure["tractates"]:
    for a in t["amudim"]:
        page = f"{a['daf']}{a['amud']}"
        segments[(t["name"], page)] = a["segmentCount"]
        for s in range(1, a["segmentCount"] + 1):
            order[(t["name"], page, s)] = len(order)

ours = defaultdict(set)
for t in structure["tractates"]:
    text = json.loads((ROOT / f"public/data/talmud/texts/{t['name']}.json").read_text())
    for by in (text["citations"], text["englishCitations"]):
        for ai, segs in by.items():
            a = t["amudim"][int(ai)]
            for si, cites in segs.items():
                for c in cites:
                    ours[c["verse"]].add((t["name"], f"{a['daf']}{a['amud']}", int(si) + 1))

REF = re.compile(r"^(.+) (\d+[ab]):(\d+)(?:-(?:(\d+[ab]):)?(\d+))?$")
index = p.shelves()
seen = set()
works = Counter()
kinds = Counter()
unread = Counter()
widths = Counter()
theirs = defaultdict(set)
spans = defaultdict(list)
for path in sorted((EXPORT / "sefaria-links").glob("links*.csv")):
    with open(path, encoding="utf-8") as f:
        rows = csv.reader(f)
        next(rows)
        for row in rows:
            if len(row) < 7:
                continue
            c1, c2, connection, w1, w2, k1, k2 = row[:7]
            pair = frozenset({c1, c2})
            if pair in seen:
                continue
            seen.add(pair)
            for verse_side, other, work, category in ((c2, c1, w1, k1), (c1, c2, w2, k2)):
                verses = p.parse_verse_refs(verse_side)
                if not verses:
                    continue
                if p.link_bucket(p.resolve_shelf(work, category, index), connection) != "Talmud":
                    continue
                kept = [v for v in verses if p.is_on_sefaria(work, v)]
                works["Jerusalem" if "Jerusalem" in work else "Bavli" if any(
                    work == t["name"] for t in structure["tractates"]) else work] += len(kept)
                m = REF.match(other.strip())
                if not m or (m[1], m[2]) not in segments:
                    if "Jerusalem" not in work:
                        unread[work] += len(kept)
                    continue
                kinds[connection] += len(kept)
                first = order.get((m[1], m[2], int(m[3])))
                last = order.get((m[1], m[4] or m[2], int(m[5]))) if m[5] else first
                if first is None or last is None:
                    unread["no such segment"] += len(kept)
                    continue
                widths[min(last - first + 1, 6)] += len(kept)
                for b, c, v in kept:
                    vid = f"{b.replace(' ', '.')}.{c}.{v}"
                    spans[vid].append((first, last))
                    theirs[vid].add(first)

print("By work:", works.most_common(12))
print("Kinds of link, Bavli:", kinds.most_common(8))
print("Not read:", unread.most_common(8))
print("Segments a link covers (6 = more):", sorted(widths.items()))
print("Bavli verse/passage pairs:", sum(map(len, spans.values())), "on", len(spans), "verses")

# Of our pairs, how many does some Sefaria link to that verse cover, and the reverse.
covered = sum(any(a <= order[s] <= b for a, b in spans[v]) for v, ss in ours.items() for s in ss)
total = sum(map(len, ours.values()))
print(f"Ours that Sefaria's links cover: {covered} of {total}")
back = near = 0
for v, ss in spans.items():
    mine = [order[s] for s in ours.get(v, ())]
    back += sum(any(a <= m <= b for m in mine) for a, b in ss)
    near += sum(any(a - 3 <= m <= b + 3 for m in mine) for a, b in ss)
print(f"Sefaria's that ours cover: {back}, within 3 segments: {near}, of {sum(map(len, spans.values()))}")

at = {i: s for s, i in order.items()}
import random  # noqa: E402

random.seed(5)
missing = [(v, a, b) for v, ss in spans.items() for a, b in ss
           if not any(a - 3 <= order[s] <= b + 3 for s in ours.get(v, ()))]
print("Sefaria's with nothing of ours near:", len(missing))
for v, a, b in random.sample(missing, 25):
    t, page, s = at[a]
    print(f"  {v}  {t} {page}:{s}" + (f" (+{b - a})" if b > a else ""))
extra = [(v, s) for v, ss in ours.items() for s in ss
         if not any(a <= order[s] <= b for a, b in spans[v])]
print("Ours with no Sefaria link:", len(extra))
for v, (t, page, s) in random.sample(sorted(extra), 12):
    print(f"  {v}  {t} {page}:{s}")

union = defaultdict(set)
for v, ss in spans.items():
    union[v] |= {a for a, _ in ss}
for v, ss in ours.items():
    union[v] |= {order[s] for s in ss}
for name, m in (("ours", ours), ("Sefaria's", theirs)):
    sizes = sorted(len(s) for s in m.values() if s)
    print(name, "verses", len(sizes), "pairs", sum(sizes), "median", sizes[len(sizes) // 2],
          "90%", sizes[int(len(sizes) * .9)], "99%", sizes[int(len(sizes) * .99)], "max", sizes[-1])
