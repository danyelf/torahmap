// Which prefix runs in the Talmud would a rule refuse, and how often?
// For every written word, every split into a run of prefix letters and a
// remainder that also stands alone (at least MIN times), grouped by the run.
// Usage: [TOP=n] node scripts/search/prefix-order-report.ts [pattern]
import { readFileSync } from 'node:fs';
import { PREFIX_LETTER, PREFIX_RUN } from '../../packages/hebrew/src/language.ts';

const MIN = 5;
const PREFIX = new RegExp(`^${PREFIX_LETTER.source}+$`);
const rule = process.argv[2] ? new RegExp(`^(?:${process.argv[2]})$`) : PREFIX_RUN;

const text = JSON.parse(readFileSync('public/data/talmud/search.json', 'utf8'));
const counts = new Map<string, number>();
const walk = (v: unknown) => {
  if (typeof v === 'string')
    for (const w of v.match(/[א-ת]+/g) ?? []) counts.set(w, (counts.get(w) ?? 0) + 1);
  else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === 'object') Object.values(v).forEach(walk);
};
walk(text);

let allowed = 0;
let any = 0;
const refused = new Map<string, { total: number; examples: [string, number][] }>();
for (const [word, n] of counts)
  for (let i = 1; i < word.length - 1; i++) {
    const run = word.slice(0, i);
    const rest = word.slice(i);
    if (!PREFIX.test(run) || (counts.get(rest) ?? 0) < MIN) continue;
    any += n;
    if (rule.test(run)) {
      allowed += n;
      continue;
    }
    const r = refused.get(run) ?? { total: 0, examples: [] };
    r.total += n;
    r.examples.push([`${run}+${rest}`, n]);
    refused.set(run, r);
  }

for (const [run, { total, examples }] of [...refused]
  .sort((a, b) => b[1].total - a[1].total)
  .slice(0, 40)) {
  const top = examples.sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP ?? 8));
  console.log(`${run}\t${total}\t${top.map(([w, n]) => `${w} ${n}`).join(', ')}`);
}
console.log(`allowed ${allowed} of ${any} splits`);
