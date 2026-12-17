/**
 * Writes public/data/search/english-alignment.json from the replies align.ts kept:
 *
 *     node scripts/alignment/write.ts <model>
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALIGNMENT_FILE, type Alignment } from '@torahmap/tanakh/alignment.ts';
import { verseId } from '@torahmap/link/tanakh';
import { allPassages, placeOf, replyFile, type Reply } from './align.ts';

const model = process.argv[2];
const alignment: Alignment = {};
const missing: string[] = [];
for (const keys of allPassages()) {
  const file = replyFile(model, keys);
  if (!existsSync(file)) {
    missing.push(keys[0]);
    continue;
  }
  const { pairings } = JSON.parse(readFileSync(file, 'utf8')) as Reply;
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
