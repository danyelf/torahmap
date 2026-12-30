"""Sorts the verse links Sefaria has and the Talmud map lacks by what the passage itself shows.

    python3 -I docs/plans/2026-12-29-missing-verse-links/causes.py <checkout with the links export> \
        <the Talmud's raw texts> <file to write every missing link to>
"""

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts/overlays/commentary"))
import process_sefaria_links as p  # noqa: E402

EXPORT = Path(sys.argv[1]).resolve() / "data/overlays/commentary"
RAW = Path(sys.argv[2])
p.COMMENTARY_DATA = EXPORT
csv.field_size_limit(10**9)
REF = re.compile(r"^(.+) (\d+[ab]):(\d+)(?:-(?:(\d+[ab]):)?(\d+))?$")

structure = json.loads((ROOT / "public/data/talmud/structure.json").read_text())
TRACTATES = {t["name"] for t in structure["tractates"]}


def read_links(path):
    """The pairs of citations in one export file that join a verse to a Bavli passage."""
    found = []
    with open(path, encoding="utf-8") as f:
        rows = csv.reader(f)
        next(rows)
        for row in rows:
            if len(row) < 7 or not (row[3] in TRACTATES or row[4] in TRACTATES):
                continue
            c1, c2, connection, w1, w2 = row[:5]
            verse, passage, work = (c2, c1, w1) if w1 in TRACTATES else (c1, c2, w2)
            verses = [v for v in p.parse_verse_refs(verse) if p.is_on_sefaria(work, v)]
            if verses:
                found.append((verse, passage.strip(), connection, verses))
    return found


POINTS = re.compile(r"[\u0591-\u05BD\u05BF-\u05C7]")


def words(text):
    text = re.sub(r"<[^>]*>", " ", text)
    text = POINTS.sub("", text.replace("\u05BE", " "))
    text = re.sub(r"\([^)]*\)", " ", text)
    out = []
    for w in text.split():
        name = re.fullmatch(r"[^א-ת]*([בהוכלמש]?)(?:ה['׳]|י['\"׳״]י)[^א-ת]*", w)
        w = name[1] + "יהוה" if name else re.sub(r"[^א-ת]", "", w)
        if len(w) > 1 and w != "וגו":
            out.append(re.sub(r"[וי]", "", w))
    return [w for w in out if w]


def same(a, b):
    def off(x, y):
        return len(x) > 2 and x[0] in "בהכלמש" and x[1:] == y
    return a == b or off(a, b) or off(b, a)


def run(verse, passage):
    """The most of the verse's words the passage holds in a row, and those words."""
    best = []
    for i in range(len(verse)):
        for j in range(len(passage)):
            n = 0
            while i + n < len(verse) and j + n < len(passage) and same(verse[i + n], passage[j + n]):
                n += 1
            if n > len(best):
                best = passage[j:j + n]
    return best


# As scripts/talmud/englishCitations.ts reads a reference, with what follows its first verse.
BOOK = "|".join(re.escape(b).replace("\\ ", r"\s+") for b in p.BOOKS_LONGEST_FIRST)
PART = re.compile(
    rf"(?:({BOOK})[\s:]*)?(?:(\d+):\s*)?(\d+)(?:\s*[–-]\s*(?:(\d+):\s*)?(\d+))?", re.I)


def english_names(text):
    """The verses a segment's references name: each one's first, and the rest of its ranges and lists."""
    text = re.sub(r"\s+", " ", re.sub(r"[*_]", "", text))
    first, ranged, listed = set(), set(), set()
    for ref in re.finditer(rf"\(\s*(?:(?:see|e\.g\.)[,\s]+)*((?:{BOOK})[\s:]*\d+:\s*\d+[^()]*)\)", text, re.I):
        book = chapter = None
        for n, part in enumerate(re.split(r"[,;]|\band\b", ref[1])):
            m = PART.match(re.sub(r"^\s*(?:see|also|e\.g\.|\s)*", "", part))
            if not m:
                break  # "Leviticus 1:4, and Rashi there": no more verses
            if m[1]:
                book = next(b for b in p.BOOKS_LONGEST_FIRST if b.lower() == re.sub(r"\s+", " ", m[1]).lower())
                chapter = None
            chapter = int(m[2]) if m[2] else chapter
            if chapter is None:
                break
            tail = f"-{m[4] + ':' if m[4] else ''}{m[5]}" if m[5] else ""
            verses = p.parse_verse_refs(f"{book} {chapter}:{m[3]}{tail}")
            (first if n == 0 else listed).update(verses[:1])
            ranged.update(verses[1:])
    return first, ranged, listed


def main():
    with Pool(8) as pool:
        files = pool.map(read_links, sorted((EXPORT / "sefaria-links").glob("links*.csv")), 1)

    order, at, hebrew, english, wiki = {}, [], [], [], []
    ours = defaultdict(set)
    for t in structure["tractates"]:
        name = t["name"]
        text = json.loads((ROOT / f"public/data/talmud/texts/{name}.json").read_text())
        en = json.loads((ROOT / f"public/data/talmud/english/{name}.json").read_text())
        wt = json.loads((RAW / name / "wikisource.json").read_text())["text"]
        wt = wt[next(i for i, a in enumerate(wt) if a):]
        for ai, a in enumerate(t["amudim"]):
            page = f"{a['daf']}{a['amud']}"
            for s in range(a["segmentCount"]):
                order[(name, page, s + 1)] = len(at)
                for by in ("citations", "englishCitations"):
                    for c in text[by].get(str(ai), {}).get(str(s), []):
                        ours[c["verse"]].add(len(at))
                at.append(f"{name} {page}:{s + 1}")
                hebrew.append(text["amudim"][ai][s])
                english.append(en[ai][s])
                wiki.append(re.sub(r"<[^>]*>", "", wt[ai][s]) if s < len(wt[ai]) else "")

    ours = dict(ours)
    tanakh = json.loads((ROOT / "public/data/all-texts.json").read_text())
    verse_text = lambda b, c, v: he_of(tanakh, b, c, v)  # noqa: E731
    cited_text = lambda u: verse_text(u.rsplit(".", 2)[0].replace(".", " "), *u.rsplit(".", 2)[1:])  # noqa: E731
    vid = lambda v: f"{v[0].replace(' ', '.')}.{v[1]}.{v[2]}"  # noqa: E731

    seen, missing, total = set(), [], 0
    done = set()
    for file in files:
        for verse, passage, connection, verses in file:
            if (verse, passage) in seen:
                continue
            seen.add((verse, passage))
            m = REF.match(passage)
            if not m or (m[1], m[2], int(m[3])) not in order:
                continue
            a = order[(m[1], m[2], int(m[3]))]
            b = order.get((m[1], m[4] or m[2], int(m[5]))) if m[5] else a
            if b is None:
                continue
            total += len(verses)
            for v in verses:
                if any(a <= s <= b for s in ours.get(vid(v), ())):
                    continue
                near = any(a - 3 <= s <= b + 3 for s in ours.get(vid(v), ()))
                mates = any(a <= s <= b for u in verses for s in ours.get(vid(u), ()))
                missing.append(dict(v=v, link=verse, at=at[a], a=a, b=b, kind=connection,
                                    near=near, of=len(verses), mates=mates,
                                    again=(tuple(v), a, b) in done))
                done.add((tuple(v), a, b))

    cited_in = defaultdict(set)
    for u, ss in ours.items():
        for s in ss:
            cited_in[s].add(u)
    causes = Counter()
    for x in missing:
        b, c, v = x["v"]
        span = range(x["a"], x["b"] + 1)
        he = " ".join(hebrew[i] for i in span)
        en = " ".join(english[i] for i in span)
        text = verse_text(b, c, v)
        found = run(words(text), words(he))
        _, ranged, listed = english_names(en)
        x["run"], x["words"] = len(found), " ".join(found)
        # Whether a verse the map cites there holds as many of the same words: Exodus 29:39 and Numbers 28:4.
        x["parallel"] = any(len(run(words(cited_text(u)), found)) >= len(found) > 0
                            for i in span for u in cited_in[i])
        x["englishNames"] = (b, c, v) in ranged | listed
        page = at[x["a"]].split(":")[0]
        mine = ours.get(vid(x["v"]), ())
        x["page"] = [at[s] for s in mine if at[s].split(":")[0] == page]
        x["cites"] = sorted(u for i in span for u in cited_in[i])
        x["neighbor"] = any(s in span for d in (-3, -2, -1, 1, 2, 3) for s in ours.get(vid((b, c, v + d)), ()))
        x["verseText"], x["he"], x["en"] = text, he, en
        x["wiki"] = " ".join(wiki[i] for i in span)
        x["cause"] = (
            "counted twice: another link to the same verse and passage" if x["again"] else
            "the English names it, in a range" if (b, c, v) in ranged else
            "the English names it, later in a list" if (b, c, v) in listed else
            "the map has it within 3 segments" if x["near"] else
            "the map has it further off on the same page" if x["page"] else
            "one verse of a range Sefaria links; the map cites another of the range" if x["mates"] else
            "one verse of a range Sefaria links; the map cites none of it" if x["of"] > 1 else
            "its words are there, and in a verse the map cites there" if x["run"] >= 2 and x["parallel"] else
            "3 or more of its words in a row are in the passage" if x["run"] >= 3 else
            "2 of its words in a row are in the passage" if x["run"] == 2 else
            "no 2 of its words in a row are in the passage")
        causes[x["cause"]] += 1
        if x["neighbor"]:
            causes["  neighbor cited: " + x["cause"]] += 1
    print("Links to a verse:", total, " missing:", len(missing))
    for cause, n in causes.most_common():
        print(f"{n:6}  {cause}")
    # What reading whole ranges and lists would add to the overlay.
    added = Counter()
    verses, gains = set(), Counter()
    for i, en in enumerate(english):
        _, ranged, listed = english_names(en)
        for kind, names in (("ranges", ranged), ("lists", listed - ranged)):
            new = {vid(u) for u in names} - cited_in[i]
            added[kind] += len(new)
            verses |= new
            for u in new:
                gains[u] += 1
    print("Largest gains:", [(u, len(ours.get(u, ())), n) for u, n in sorted(gains.items(), key=lambda g: -g[1])[:12]])
    print("Reading the rest of each reference adds, by", dict(added),
          "to", sum(map(len, ours.values())), "; verses cited go from", len(ours), "to", len(verses | set(ours)))
    Path(sys.argv[3]).write_text(json.dumps(missing, ensure_ascii=False))


def he_of(tanakh, book, chapter, verse):
    """A verse's Hebrew in all-texts.json, or nothing."""
    try:
        return tanakh[book][str(chapter)][str(verse)]["he"]
    except (KeyError, TypeError):
        return ""


if __name__ == "__main__":
    main()
