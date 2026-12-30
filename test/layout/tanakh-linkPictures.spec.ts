// The pictures link previews show are painted without the map's shader; this holds them to it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { readLink } from '@torahmap/link';
import { LINK_KEYS, pictureFile } from '@torahmap/overlay-catalog';
import { TANAKH } from '@torahmap/site';
import { CARD } from '@torahmap/kit/contracts/page.ts';
import { test } from '../browser/fakeMap.ts';
import { REAL_MAP } from '../browser/realMap.ts';
import { drawCard, wholeTanakh } from './card.ts';

// The mean difference of a pixel, of 255. The two agree to 2.1 at most; without the stubs, Rashi's
// is 8.
const MOST = 3;

const ROOT = join(import.meta.dirname, '../..');

test.describe('a link’s picture looks like the map', { tag: REAL_MAP }, () => {
  test.use({ viewport: CARD, deviceScaleFactor: 2 });

  for (const link of [
    'overlay=text-dating',
    'overlay=trop&trop=zaqef-qatan', // glowing standouts
    'overlay=references&category=Rashi', // stubs
    'overlay=haftarah', // stripes
  ]) {
    test(link, async ({ page }, info) => {
      const map = PNG.sync.read(
        await drawCard(page, { path: TANAKH.path, link: `${link}&${wholeTanakh()}` }),
      );

      const file = pictureFile(readLink(link, LINK_KEYS))!;
      const out = info.outputPath('pictures');
      execFileSync('pnpm', ['link-pictures', out, file], { cwd: ROOT });
      const picture = PNG.sync.read(readFileSync(join(out, file)));

      const channels = [...map.data.keys()].filter((i) => i % 4 !== 3);
      const apart = channels.reduce((sum, i) => sum + Math.abs(map.data[i] - picture.data[i]), 0);
      expect(apart / channels.length).toBeLessThan(MOST);
    });
  }
});
