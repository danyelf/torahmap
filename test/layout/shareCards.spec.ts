// Redraws the pictures link previews show, on the runs that take screenshots
// (pnpm shots, pnpm test:layout:shots). Each camera is worked out from the layout.
import { TANAKH } from '@torahmap/site';
import { test } from '../browser/fakeMap.ts';
import { hold } from '../browser/page.ts';
import { standInTextsFile } from './visTexts.ts';
import { computeLayout as computeVisLayout, programBox } from '@torahmap/ieeevis/layout.ts';
import { IEEEVIS_PATH } from '@torahmap/ieeevis/page.ts';
import {
  STRUCTURE_FILE as VIS_STRUCTURE,
  TEXTS_FILE as VIS_TEXTS,
} from '@torahmap/ieeevis/data.ts';
import { SIDDUR_PATH } from '@torahmap/siddur/page.ts';
import { cameraLink, drawCard, readJson, wholeTanakh } from './card.ts';
import { stopAt } from './siddur.ts';
import { cardCamera, LABELS_FILE, MARGIN } from '../../build/link-pictures/camera.ts';
import { CARD } from '@torahmap/kit/contracts/page.ts';

const JPEG = { type: 'jpeg', quality: 85 } as const;

test.describe('share cards', () => {
  test.skip(!process.env.SCREENSHOTS, 'the cards are redrawn only by the screenshot run');
  test.use({ viewport: CARD, deviceScaleFactor: 2 });

  // build/link-pictures/ paints the squares itself, and lays these over them.
  test('the names and title of the Tanakh’s link pictures', async ({ page }) => {
    await drawCard(
      page,
      {
        path: TANAKH.path,
        link: wholeTanakh(),
        style: 'html,body{background:transparent!important}#canvas{visibility:hidden!important}',
      },
      { path: LABELS_FILE, omitBackground: true },
    );
  });

  test('the Tanakh card shows the whole map', async ({ page }) => {
    await drawCard(
      page,
      {
        path: TANAKH.path,
        link: `overlay=references&${wholeTanakh()}`,
      },
      { ...JPEG, path: 'public/og-image.jpg' },
    );
  });

  test('the VIS card shows the days across and the top of each', async ({ page }) => {
    (await hold(page, [VIS_TEXTS], standInTextsFile()))();
    const laid = computeVisLayout(readJson(VIS_STRUCTURE) as never);
    await drawCard(
      page,
      {
        path: IEEEVIS_PATH,
        link: `overlay=kinds&${cameraLink(cardCamera(programBox(laid), MARGIN, false))}`,
      },
      { ...JPEG, path: 'public/ieeevis-og-image.jpg' },
    );
  });

  // Vayehi Binsoa at Micah 4:2: one line whose hops cross the Torah, the Prophets and the Writings.
  test('the siddur card shows a line hopping across the map', async ({ page }) => {
    await drawCard(
      page,
      {
        path: SIDDUR_PATH,
        link: `at=${stopAt('Micah.4.2')}`,
      },
      { ...JPEG, path: 'public/siddur-og-image.jpg' },
    );
  });
});
