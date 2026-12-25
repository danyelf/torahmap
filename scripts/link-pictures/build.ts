// Draws the finished pictures link previews show, one for each setting of each overlay, into the
// built site; the last step of `pnpm build`. Given a folder and a name, draws the pictures whose
// name has that in it, into that folder:
//
//   pnpm exec tsx --import ./scripts/print/no-css.ts scripts/link-pictures/build.ts out trop

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pictureFile } from '@torahmap/overlay-catalog';
import { drawLink, pictureLinks } from './picture.ts';

const [out = join(import.meta.dirname, '../../dist'), named = ''] = process.argv.slice(2);

const written = new Set<string>();
for (const link of pictureLinks()) {
  const file = pictureFile(link);
  if (!file) throw new Error(`No name for the picture of ${JSON.stringify(link)}`);
  if (written.has(file)) throw new Error(`Two pictures are named ${file}`);
  written.add(file);
  if (!file.includes(named)) continue;
  const path = join(out, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, drawLink(link));
}
