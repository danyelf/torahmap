#!/usr/bin/env python3
"""
How the Tanakh's dictionary words (BHSA lexemes) group into families sharing a
root, by the rule docs/plans/2026-12-01-related-words.md proposes: BHSA's own
root where it records one, otherwise the word's dictionary spelling, which for a
verb is its root. Hebrew and Aramaic are kept apart. Prints the totals and the
family of each word named.

Usage:
  .venv/bin/python scripts/search/related-words-report.py [consonants ...]

Words are named in BHSA's transliteration (MLK, CPV, XV>), since that is how
the families are keyed.
"""

import collections
import importlib.util
import os
import re
import sys

from tf.fabric import Fabric

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "generate_lexeme_index", os.path.join(HERE, "generate-lexeme-index.py"))
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)

BHSA = generator.BHSA_LOCATION
EXAMPLES = ["MLK", "QDC", "CLM", "CPV", "XV>", "DBR", "<LH", "JCB", "CM<", "ZBX"]

api = Fabric(locations=BHSA, silent="deep").load(
    "otype lex voc_lex_utf8 gloss sp language root freq_lex", silent="deep"
)
F = api.F


lexemes = list(F.otype.s("lex"))
families = collections.defaultdict(list)
for n in lexemes:
    key = generator.root_of(F, n)
    if key:
        families[(key, F.language.v(n))].append(n)

occ = lambda ns: sum(F.freq_lex.v(n) or 0 for n in ns)
shared = [ns for ns in families.values() if len(ns) > 1]
in_shared = [n for ns in shared for n in ns]
explicit = [n for n in lexemes if F.root.v(n) and not re.fullmatch(r"<[A-Za-z]+>", F.root.v(n))]

print(f"dictionary words: {len(lexemes)}; BHSA records a root for {len(explicit)}")
print(f"families of 2 or more: {len(shared)}, holding {len(in_shared)} words, "
      f"{occ(in_shared)} of {occ(lexemes)} occurrences")
print("family size -> families:",
      dict(sorted(collections.Counter(len(ns) for ns in shared).items())))

for key in sys.argv[1:] or EXAMPLES:
    ns = families.get((key, "Hebrew"), [])
    print(f"\n{key}: " + "; ".join(
        f"{F.voc_lex_utf8.v(n)} {F.gloss.v(n)} ({F.sp.v(n)}) {F.freq_lex.v(n)}"
        for n in sorted(ns, key=lambda n: -F.freq_lex.v(n))))
