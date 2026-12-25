#!/usr/bin/env tsx
/**
 * Report how the shipped Talmud texts differ from a git revision: segments whose text changed,
 * and citations added, removed or moved.
 *
 * Usage: pnpm exec tsx scripts/talmud/diff-shipped.ts [rev]   # default HEAD
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  STRUCTURE_FILE,
  textsFile,
  type Citation,
  type TalmudStructure,
  type TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { segmentName } from './corrections.ts';

type Tractate = Pick<TalmudTractateText, 'amudim' | 'citations'>;

const rev = process.argv[2] ?? 'HEAD';

const show = (c: Citation, text: string) =>
  c.reference !== undefined
    ? `${c.verse} (reference ${c.reference})`
    : `${c.verse} "${text.slice(c.start, c.end)}"`;

const { tractates }: TalmudStructure = JSON.parse(
  readFileSync(`public/data/${STRUCTURE_FILE}`, 'utf8'),
);

for (const tractate of tractates) {
  const file = `public/data/${textsFile(tractate.name)}`;
  const now: Tractate = JSON.parse(readFileSync(file, 'utf8'));
  const before: Tractate = JSON.parse(
    execFileSync('git', ['show', `${rev}:${file}`], {
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    }),
  );
  now.amudim.forEach((segs, a) =>
    segs.forEach((seg, s) => {
      const place = segmentName(tractate, a, s);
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
