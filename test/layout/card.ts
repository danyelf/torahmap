// Screenshots of the map alone, at the size of a link preview's picture.
import { readFileSync } from 'node:fs';
import type { Page, PageScreenshotOptions } from '@playwright/test';
import { boxAround, cameraToFit, type CameraPosition } from '@torahmap/engine';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { computeLayout, getLayoutBounds } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { wholeMap } from '../../build/link-pictures/camera.ts';
import { desktopOnly, openMap } from '../browser/page.ts';

// The canvas leaves room for the panel and measures itself once at startup,
// so the panel has to be gone before the page loads, not after.
const HIDE_UI =
  '<style>#panel,#menu-toggle,#map-legend,#zoom-controls,#popup{display:none!important}' +
  ':root{--map-left:0px!important}#canvas{width:100vw!important;height:100vh!important}</style>';

export const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));

export const cameraLink = ({ zoom, x, y }: CameraPosition) =>
  `zoom=${zoom}&x=${x.toFixed(1)}&y=${y.toFixed(1)}`;

/** The part of a link that shows the whole Tanakh on a card. */
export const wholeTanakh = () => {
  const bounds = getLayoutBounds(computeLayout(readJson(STRUCTURE_FILE) as never));
  return cameraLink(wholeMap(bounds));
};

/** Room for a book's name above it, at the zoom Genesis is drawn at. */
const BOOK_NAME = 60;

/** The camera that fits Genesis in the middle of a space of this size, and where its first verse is there. */
export function genesisIn({ width, height }: { width: number; height: number }) {
  const items = computeLayout(readJson(STRUCTURE_FILE) as never);
  const genesis = items.filter((verse) => verse.book === 'Genesis');
  const camera = cameraToFit(boxAround(genesis), width, height, LINK_KEYS.zoom, {
    top: BOOK_NAME,
  });
  const [{ x, y, size }] = genesis;
  const firstVerse = {
    x: (x + size / 2 - camera.x) * camera.zoom + width / 2,
    y: (y + size / 2 - camera.y) * camera.zoom + height / 2,
  };
  return { camera, firstVerse };
}

/** Opens a link with nothing but its map, at a card’s size, and takes a screenshot. */
export async function drawCard(
  page: Page,
  { path, link, style = '' }: { path: string; link: string; style?: string },
  shot: PageScreenshotOptions = {},
): Promise<Buffer> {
  desktopOnly('the card is drawn once, at its own size');
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replace('</head>', HIDE_UI + '</head>');
      await route.fulfill({ response, body: html });
    },
  );
  await openMap(page, link, path);
  // Only now: openMap waits for the map to be seen.
  if (style) await page.addStyleTag({ content: style });
  return page.screenshot({ scale: 'css', ...shot });
}
