#!/usr/bin/env tsx
/**
 * Print shipped Talmud segments and the words each of their citations links, to write or check an
 * entry of citation-corrections.json.
 *
 * Usage: pnpm exec tsx scripts/talmud/show-segment.ts "Ketubot 8b:10" ["Nedarim 65a:1" ...]
 */

import { readFileSync } from 'node:fs';
import {
  STRUCTURE_FILE,
  amudIndex,
  textsFile,
  type TalmudStructure,
  type TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { place } from './corrections.ts';

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as T;
const { tractates } = read<TalmudStructure>(STRUCTURE_FILE);

for (const name of process.argv.slice(2)) {
  const p = place(name);
  const first = tractates.find((t) => t.name === p.tractate)!.amudim[0];
  const ai = amudIndex(p.daf, p.amud, first);
  const t = read<TalmudTractateText>(textsFile(p.tractate));
  const text = t.amudim[ai]?.[p.segment];
  console.log(`== ${name}\n${text}`);
  for (const c of t.citations[ai]?.[p.segment] ?? []) {
    const shown = c.reference ? `reference ${c.reference}` : `"${text.slice(c.start, c.end)}"`;
    console.log(`  ${c.verse}: ${shown}`);
  }
}
