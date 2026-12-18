/**
 * Writes public/data/search/english-alignment.json from the replies align.ts kept, each passage
 * from the first model named that has a reply for it:
 *
 *     node scripts/alignment/write.ts <model>...
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALIGNMENT_FILE, type Alignment } from '@torahmap/tanakh/alignment.ts';
import { verseId } from '@torahmap/link/tanakh';
import { allPassages, placeOf, replyOf } from './align.ts';

const models = process.argv.slice(2);
const alignment: Alignment = {};
const missing: string[] = [];
for (const keys of allPassages()) {
  const reply = replyOf(models, keys);
  if (!reply) {
    missing.push(keys[0]);
    continue;
  }
  const { pairings } = reply;
  for (const key of keys) {
    const { book, chapter, verse } = placeOf(key);
    alignment[verseId(book, Number(chapter), Number(verse))] = pairings[key].map((words) =>
      [...new Set(words)].sort((a, b) => a - b),
    );
  }
}

const path = join(import.meta.dirname, '../../public/data', ALIGNMENT_FILE);
writeFileSync(path, JSON.stringify(alignment));
console.log(`${Object.keys(alignment).length} verses written to ${path}`);
if (missing.length) {
  console.error(`${missing.length} passages have no reply, starting at: ${missing.join(', ')}`);
  process.exitCode = 1;
}
