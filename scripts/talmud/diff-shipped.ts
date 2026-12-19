#!/usr/bin/env tsx
/**
 * Report how the shipped Talmud texts differ from a git revision: segments whose text changed,
 * and citations added, removed or moved.
 *
 * Usage: npx tsx scripts/talmud/diff-shipped.ts [rev]   # default HEAD
 */

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

interface Citation {
  start?: number;
  end?: number;
  verse: string;
  reference?: string;
}
interface Tractate {
  amudim: string[][];
  citations: Record<string, Record<string, Citation[]>>;
}

const dir = 'public/data/talmud/texts';
const rev = process.argv[2] ?? 'HEAD';

const show = (c: Citation, text: string) =>
  c.start === undefined
    ? `${c.verse} (reference ${c.reference})`
    : `${c.verse} "${text.slice(c.start, c.end)}"`;

const amudName = (i: number) => `${Math.floor(i / 2) + 2}${i % 2 ? 'b' : 'a'}`;

for (const file of readdirSync(dir).sort()) {
  const now: Tractate = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8'));
  const before: Tractate = JSON.parse(
    execFileSync('git', ['show', `${rev}:${dir}/${file}`], {
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    }),
  );
  const name = file.replace('.json', '');
  now.amudim.forEach((segs, a) =>
    segs.forEach((seg, s) => {
      const place = `${name} ${amudName(a)}:${s + 1}`;
      const old = before.amudim[a]?.[s];
      if (old !== seg) console.log(`TEXT ${place}\n  - ${old}\n  + ${seg}`);
      const was = (before.citations[a]?.[s] ?? []).map((c) => show(c, old ?? ''));
      const is = (now.citations[a]?.[s] ?? []).map((c) => show(c, seg));
      if (was.join('|') !== is.join('|'))
        console.log(
          `CITE ${place}\n${was.map((w) => `  - ${w}`).join('\n')}\n${is.map((w) => `  + ${w}`).join('\n')}`,
        );
    }),
  );
}
