// Compares the quotes of the siddur's Shabbat morning with the liturgy map's, and writes what each
// has that the other lacks. Run from the repo root: node docs/plans/2026-12-28-shared-service/compare.ts lists.json
import { readFileSync, writeFileSync } from 'node:fs';
const J = (p: string) => JSON.parse(readFileSync('public/data/' + p, 'utf8'));
const sk = (t: string) =>
  t
    .replace(/<[^>]+>/g, ' ')
    .replace(/־/g, ' ')
    .replace(/[\u0591-\u05c7\u034f]/g, '')
    .replace(/(^|\s)(ו?[בלכמש]?)ה'/g, '$1$2יהוה')
    .replace(/[^\u05d0-\u05ea ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/(?!^)[וי]/g, ''));
const st = J('liturgy/shabbat/structure.json'),
  he = J('liturgy/shabbat/texts.json').he,
  all = J('all-texts.json');
const verse = (id: string) => {
  const m = id.match(/^(.*)\.(\d+)\.(\d+)$/)!;
  return (
    all[m[1].replaceAll('_', ' ')]?.[m[2]]?.[m[3]]?.he ??
    all[m[1].replaceAll('.', ' ')]?.[m[2]]?.[m[3]]?.he ??
    ''
  );
};
const idOf = (r: string) => {
  const m = r.match(/^(.*) (\d+):(\d+)$/)!;
  return m[1].replaceAll(' ', '.') + '.' + m[2] + '.' + m[3];
};
type Sq = {
  id: string;
  svc: string;
  sec: string;
  pr: string;
  text: string;
  w: string[];
  src: string[];
  raw: any[];
};
const sq: Sq[] = [];
for (const v of st.services)
  if (['shacharit', 'musaf'].includes(v.slug))
    for (const s of v.sections)
      for (const p of s.prayers)
        for (const q of p.squares)
          if (he[q.id])
            sq.push({
              id: q.id,
              svc: v.slug,
              sec: s.name ?? s.en,
              pr: p.name ?? '',
              text: he[q.id],
              w: sk(he[q.id]),
              src: (q.sources ?? []).map((x: any) => idOf(x.ref)),
              raw: q.sources ?? [],
            });
const named = new Set(sq.flatMap((q) => q.src));
const f = J('siddur/shabbat-morning.json');
const stops = f.lines.flatMap((l: any) =>
  l.places.map((p: any) => ({
    ...p,
    part: f.parts[l.part],
    sec: f.text[l.text].section,
    words: f.text[l.text].words,
  })),
);
const run = (a: string[], b: string[]) => {
  let best = 0,
    at = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      let k = 0;
      while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++;
      if (k > best) {
        best = k;
        at = j;
      }
    }
  return [best, at];
};
const A: any[] = [];
stops.forEach((s: any, n: number) => {
  if (named.has(s.verses[0])) return;
  const near = s.marked.filter((m: number) => m >= s.at && m < s.at + 15);
  const q = near.map((m: number) => s.words[m]).join(' ');
  const ctx = s.words.slice(Math.max(0, s.at - 3), s.at + 9).join(' ');
  const qs = sk(q),
    vs = sk(s.verses.map(verse).join(' '));
  let best: any = [0, 0, null];
  for (const k of sq) {
    const [r, at] = run(qs, k.w);
    if (r > best[0] || (r === best[0] && r && run(sk(ctx), k.w)[0] > run(sk(ctx), best[2].w)[0]))
      best = [r, at, k];
  }
  const k = best[2] as Sq | null;
  A.push({
    stop: n,
    verses: s.verses,
    part: s.part,
    sec: s.sec,
    quote: q,
    ctx,
    vtext: verse(s.verses[0]).replace(/<[^>]+>/g, ''),
    shared: run(qs, vs)[0],
    marked: qs.length,
    vlen: sk(verse(s.verses[0])).length,
    korenRun: best[0],
    korenCtx: k ? run(sk(ctx), k.w)[0] : 0,
    ctxLen: sk(ctx).length,
    koren: k?.text,
    korenId: k?.id,
    korenSrc: k?.src,
    other: s.verses.slice(1).filter((v: string) => named.has(v)),
  });
});
const has = new Set(stops.flatMap((s: any) => s.verses));
const B: any[] = [];
const daat = f.text.flatMap((t: any) => sk(t.words.join(' ')));
const D = ' ' + daat.join(' ') + ' ';
const seen = new Map<string, any>();
for (const q of sq)
  for (const r of q.raw) {
    const v = idOf(r.ref);
    if (has.has(v)) continue;
    let e = seen.get(v);
    if (!e) {
      const words = q.text.split(' ');
      const p: string[] = [];
      for (let i = 0; i < r.words.length; i += 2)
        p.push(words.slice(r.words[i], r.words[i + 1]).join(' '));
      const ph = sk(p[0]);
      let same: string[] = [];
      stops.forEach((s: any, n: number) => {
        const m = sk(s.marked.map((m: number) => s.words[m]).join(' '));
        if (ph.length && run(ph, m)[0] >= Math.min(4, ph.length)) same.push(n + ' ' + s.verses[0]);
      });
      e = {
        verse: v,
        sec: q.sec + (q.pr ? ' / ' + q.pr : ''),
        id: q.id,
        quote: p.join(' … '),
        n: ph.length,
        vlen: sk(verse(v)).length,
        vtext: verse(v).replace(/<[^>]+>/g, ''),
        inDaat: run(ph, daat)[0],
        sameWords: same.slice(0, 3),
        times: 0,
      };
      seen.set(v, e);
      B.push(e);
    }
    e.times++;
  }
writeFileSync(process.argv[2], JSON.stringify({ A, B }, null, 1));
console.log(
  'stops',
  stops.length,
  'A',
  A.length,
  'distinct first verses',
  new Set(A.map((a) => a.verses[0])).size,
  '| B verses',
  B.length,
  '| liturgy verses',
  named.size,
  'siddur verses',
  has.size,
);
console.log('no verse text', A.filter((a) => !a.vtext).length, B.filter((b) => !b.vtext).length);
