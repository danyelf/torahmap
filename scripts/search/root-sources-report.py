#!/usr/bin/env python3
"""
How long the "Same root" lists would be with roots from three sources, and how
often the sources disagree:

  bhsa      BHSA's root where it records one, else the dictionary spelling
            (what ships today).
  spelling  bhsa, plus: a noun or adjective with no BHSA root whose letters,
            once a leading M or T and an ending H, T or WT are dropped, spell a
            verb, joins that verb's family.
  bdb       BDB's families, from the Open Scriptures lexical index: each entry
            names the entry it derives from; a family is everything that leads
            back to one root. Its entries are matched to BHSA's dictionary words
            by consonants and part of speech, then pointing, then gloss.

Usage:
  .venv/bin/python scripts/search/root-sources-report.py [HebrewLexicon dir]

The directory is a checkout of github.com/openscriptures/HebrewLexicon
(default ~/data/torahmap/tanakh/HebrewLexicon).
"""

import collections
import importlib.util
import os
import random
import re
import sys
import xml.etree.ElementTree as ET

from tf.fabric import Fabric

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "generate_lexeme_index", os.path.join(HERE, "generate-lexeme-index.py"))
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)

LEXICON = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser(
    "~/data/torahmap/tanakh/HebrewLexicon")
NS = {"x": "http://openscriptures.github.com/morphhb/namespace"}
FINALS = str.maketrans("ךםןףץ", "כמנפצ")

api = Fabric(locations=generator.BHSA_LOCATION, silent="deep").load(
    "otype lex voc_lex_utf8 lex_utf8 gloss sp language root freq_lex", silent="deep")
F = api.F
LEXEMES = list(F.otype.s("lex"))
LANG = {n: "arc" if F.language.v(n) == "Aramaic" else "heb" for n in LEXEMES}
FREQ = {n: F.freq_lex.v(n) or 0 for n in LEXEMES}


def consonants(s):
    return re.sub(r"[^א-ת]", "", s or "").translate(FINALS)


def pointed(s):
    """Letters, vowels and the shin/sin dot; no cantillation, meteg or dagesh."""
    s = (s or "").replace("ׇ", "ָ")
    return re.sub(r"[^א-תְ-ֻׁׂ]", "", s).translate(FINALS)


def words(s):
    return set(re.findall(r"[a-z]+", (s or "").lower())) - {"a", "an", "the", "of", "to", "be"}


def pos_group_bhsa(sp):
    return {"verb": "V", "subs": "N", "adjv": "N", "nmpr": "Np"}.get(sp, "other")


def pos_group_bdb(pos):
    if pos == "V":
        return "V"
    if pos in ("Np",):
        return "Np"
    if pos and pos[0] in "NA":
        return "N"
    return "other"


# --- BDB families -------------------------------------------------------------

entries = {}  # id -> dict(w, pos, defn, lang, parent)
root = ET.parse(os.path.join(LEXICON, "LexicalIndex.xml")).getroot()
for part in root.findall("x:part", NS):
    lang = part.get("{http://www.w3.org/XML/1998/namespace}lang")
    for e in part.findall("x:entry", NS):
        w = e.find("x:w", NS)
        pos = e.find("x:pos", NS)
        d = e.find("x:def", NS)
        etym = e.find("x:etym", NS)
        parent = None
        if etym is not None and etym.get("type") == "sub" and etym.text:
            parent = etym.text.strip().split(",")[0].strip()
        entries[e.get("id")] = dict(
            w=w.text if w is not None else "", pos=pos.text if pos is not None else None,
            defn=d.text if d is not None else "", lang=lang, parent=parent)


def head(eid):
    seen = set()
    while entries.get(eid, {}).get("parent") and eid not in seen:
        seen.add(eid)
        eid = entries[eid]["parent"]
    return eid


by_cons = collections.defaultdict(list)
for eid, e in entries.items():
    if e["pos"]:
        by_cons[(e["lang"], consonants(e["w"]))].append(eid)

match = {}  # lexeme -> BDB family head
how = collections.Counter()
for n in LEXEMES:
    group = pos_group_bhsa(F.sp.v(n))
    cands = [eid for eid in by_cons.get((LANG[n], consonants(F.lex_utf8.v(n))), [])
             if pos_group_bdb(entries[eid]["pos"]) == group]
    if not cands:
        how["no entry"] += 1
        continue
    heads = {head(c) for c in cands}
    if len(heads) == 1:
        how["one family"] += 1
        match[n] = heads.pop()
        continue
    exact = [c for c in cands if pointed(entries[c]["w"]) == pointed(F.voc_lex_utf8.v(n))]
    if len({head(c) for c in exact}) == 1:
        how["by pointing"] += 1
        match[n] = head(exact[0])
        continue
    g = words(F.gloss.v(n))
    scored = sorted(((len(g & words(entries[c]["defn"])), c) for c in cands), reverse=True)
    if scored[0][0] > 0 and (len(scored) == 1 or scored[1][0] < scored[0][0]):
        how["by gloss"] += 1
        match[n] = head(scored[0][1])
        continue
    how["ambiguous"] += 1


# --- the three sources ---------------------------------------------------------

def bhsa_key(n):
    k = generator.root_of(F, n)
    return (k, LANG[n]) if k else None


verbs = collections.defaultdict(list)
for n in LEXEMES:
    if F.sp.v(n) == "verb":
        verbs[(re.sub(r"[\[/=]", "", F.lex.v(n)), LANG[n])].append(n)


def stems(c):
    for pre in ("", "M", "T"):
        for suf in ("", "H", "T", "WT"):
            if (pre or suf) and c.startswith(pre) and c.endswith(suf) and len(c) > len(pre) + len(suf) + 1:
                yield c[len(pre):len(c) - len(suf)]


def spelling_key(n):
    if F.sp.v(n) in ("subs", "adjv") and not generator.bhsa_root(F, n):
        c = re.sub(r"[\[/=]", "", F.lex.v(n))
        hits = [v for s in stems(c) for v in verbs.get((s, LANG[n]), [])]
        if hits:
            return bhsa_key(max(hits, key=FREQ.get))
    return bhsa_key(n)


def bdb_key(n):
    return (match[n], LANG[n]) if n in match else None


SOURCES = {"bhsa": bhsa_key, "spelling": spelling_key, "bdb": bdb_key}


def families(key):
    fam = collections.defaultdict(set)
    for n in LEXEMES:
        k = key(n)
        if k:
            fam[k].add(n)
    member = {n: ns for ns in fam.values() if len(ns) > 1 for n in ns}
    return member


def name(n):
    return f"{F.voc_lex_utf8.v(n)} {F.gloss.v(n)} ({F.sp.v(n)}, {FREQ[n]})"


def pairs(member):
    return {frozenset((a, b)) for a, ns in member.items() for b in ns if a < b}


# --- report ---------------------------------------------------------------------

total_occ = sum(FREQ.values())
matched_occ = sum(FREQ[n] for n in match)
print(f"BDB matched {len(match)} of {len(LEXEMES)} dictionary words "
      f"({100 * matched_occ / total_occ:.1f}% of occurrences): {dict(how)}")
for sp in ("verb", "subs", "adjv", "nmpr"):
    ns = [n for n in LEXEMES if F.sp.v(n) == sp]
    print(f"  {sp}: {sum(n in match for n in ns)} of {len(ns)}")

members = {s: families(k) for s, k in SOURCES.items()}
BUCKETS = [(1, 1), (2, 2), (3, 3), (4, 5), (6, 9), (10, 19), (20, 49), (50, 10**6)]
print("\nother words in a word's list (words | share of occurrences of words with a list)")
print(f"{'':10}" + "".join(f"{f'{a}' if a == b else f'{a}-{b}' if b < 10**6 else f'{a}+':>16}" for a, b in BUCKETS)
      + f"{'no list':>16}{'longest':>10}")
for s, member in members.items():
    with_list = sum(FREQ[n] for n in member)
    cells = []
    for a, b in BUCKETS:
        ns = [n for n, fam in member.items() if a <= len(fam) - 1 <= b]
        cells.append(f"{len(ns):>7} | {100 * sum(FREQ[n] for n in ns) / max(with_list, 1):3.0f}%")
    longest = max((len(f) - 1 for f in member.values()), default=0)
    print(f"{s:10}" + "".join(f"{c:>16}" for c in cells)
          + f"{len(LEXEMES) - len(member):>16}{longest:>10}"
          + f"   ({100 * with_list / total_occ:.0f}% of occurrences have a list)")

P = {s: pairs(m) for s, m in members.items()}
both = lambda p: all(n in match for n in p)
bhsa_p = [p for p in P["bhsa"] if both(p)]
print(f"\nBHSA's links between two words BDB matched: {len(bhsa_p)}; "
      f"BDB agrees on {sum(p in P['bdb'] for p in bhsa_p)}")
new_spelling = P["spelling"] - P["bhsa"]
judged = [p for p in new_spelling if both(p)]
print(f"links the spelling rule adds: {len(new_spelling)}; BDB matched both words of {len(judged)}, "
      f"agrees on {sum(p in P['bdb'] for p in judged)}")
new_bdb = P["bdb"] - P["bhsa"]
print(f"links BDB adds: {len(new_bdb)}")

rng = random.Random(718)


def show(title, ps, k=25):
    print(f"\n{title} (random {min(k, len(ps))} of {len(ps)})")
    for p in rng.sample(sorted(ps, key=lambda p: sorted(p)), min(k, len(ps))):
        a, b = sorted(p)
        print(f"  {name(a)}  ~  {name(b)}")


show("spelling-rule links BDB rejects", [p for p in judged if p not in P["bdb"]])
show("spelling-rule links BDB confirms", [p for p in judged if p in P["bdb"]], 10)
show("BDB links BHSA lacks", new_bdb, 40)
show("BHSA links BDB rejects", [p for p in bhsa_p if p not in P["bdb"]])

print("\nexamples")
for lex in ("BW>[", "CWB[", "CPV[", "MLK[", "ZBX[", "XV>[", "JCB[", ">LHJM/", "<WLM/"):
    ns = [n for n in LEXEMES if F.lex.v(n) == lex]
    for s, member in members.items():
        fam = sorted(member.get(ns[0], set()) - {ns[0]}, key=lambda n: -FREQ[n]) if ns else []
        print(f"  {lex:8} {s:9} {len(fam):3}: " + "; ".join(name(n) for n in fam[:12])
              + (" …" if len(fam) > 12 else ""))

# Two BHSA homographs (same letters, told apart by BHSA's = marks) in one BDB
# family. Some are BDB's own view (staff and couch both come from נטה); the rest
# are the matching taking the wrong homograph, which only a hand check tells apart.
collapsed = [p for p in P["bdb"]
             if len({re.sub(r"=+", "", F.lex.v(n)) for n in p}) == 1]
print(f"\nBDB links joining two BHSA homographs: {len(collapsed)} of {len(P['bdb'])}")
show("of them", collapsed, 15)

with_name = [p for p in new_bdb if any(F.sp.v(n) == "nmpr" for n in p)]
print(f"\nBDB links BHSA lacks that involve a proper name: {len(with_name)} of {len(new_bdb)}")
show("of them", with_name, 12)
