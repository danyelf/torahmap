// Draws the docs' example pictures (pnpm docs:pictures), each from its share link. DOCS_PICTURES
// is "all", or the ids to redraw, comma-separated.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { devices } from '@playwright/test';
import { test } from '../browser/fakeMap.ts';
import { desktopOnly, openMap } from '../browser/page.ts';
import { REAL_MAP } from '../browser/realMap.ts';
import { DOCS_TEXTS, PICTURE_EXT } from '@torahmap/docs';
import { picturesDir, readExamples } from '@torahmap/docs/vite-plugin';
import { SCREENS } from '../browser/screens.ts';

const asked = process.env.DOCS_PICTURES;
const wanted = (id: string) => asked === 'all' || (asked ?? '').split(',').includes(id);

const SIZES = {
  desktop: SCREENS.find((s) => s.name === 'desktop')!.use,
  phone: { viewport: devices['iPhone 13'].viewport, hasTouch: true, isMobile: true },
};

for (const text of DOCS_TEXTS) {
  for (const example of readExamples(text).filter((e) => wanted(e.id))) {
    test.describe(`docs picture ${text.name}/${example.id}`, { tag: REAL_MAP }, () => {
      test.use({
        ...SIZES[example.size],
        ...(example.clip ? { deviceScaleFactor: 2 } : {}),
      });
      test('draws', async ({ page }) => {
        desktopOnly('each picture is drawn once, at its own size');
        await openMap(page, example.link, text.mapPath);
        mkdirSync(picturesDir(text), { recursive: true });
        const out = resolve(picturesDir(text), example.id + PICTURE_EXT);
        writeFileSync(
          out,
          await page.screenshot({
            type: 'jpeg',
            quality: 80,
            clip: example.clip,
            scale: example.clip ? 'device' : 'css',
          }),
        );
      });
    });
  }
}
