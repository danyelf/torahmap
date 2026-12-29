// The faces the prints are set in. A face that fails to load leaves Chromium
// to substitute one silently, so the run checks each before drawing.
//
// Inter comes as one file per weight, not Google Fonts' variable font:
// Chromium embeds a variable font in a PDF as Type 3, which some print shops'
// software handles badly.

import { chromium, type Page } from 'playwright';

export const HEBREW = 'David Libre';
export const LATIN = 'Inter';

const INTER = 'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.3.0/files';

/** What the page's head needs to load every face. */
export const FONT_HEAD = [
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=David+Libre:wght@700&display=block">',
  '<style>',
  ...[400, 600, 700].map(
    (w) =>
      `@font-face { font-family: "${LATIN}"; font-weight: ${w}; font-display: block; ` +
      `src: url(${INTER}/inter-latin-${w}-normal.woff2) format("woff2"); }`,
  ),
  '</style>',
].join('\n');

export interface Face {
  family: string;
  weight: number;
}

export const FACES: Face[] = [
  { family: HEBREW, weight: 700 },
  { family: LATIN, weight: 400 },
  { family: LATIN, weight: 600 },
  { family: LATIN, weight: 700 },
];

/** A face as the page's document.fonts reports it. */
export interface LoadedFace {
  family: string;
  weight: string;
  status: string;
}

/**
 * The faces the page did not load. Asked of document.fonts.check instead,
 * the page answers yes for a family it has no face for at all, which is what
 * an unreachable stylesheet leaves.
 */
export function unloadedFaces(faces: Face[], loaded: LoadedFace[]): Face[] {
  return faces.filter(
    (face) =>
      !loaded.some(
        (l) =>
          l.family.replace(/"/g, '') === face.family &&
          l.weight === String(face.weight) &&
          l.status === 'loaded',
      ),
  );
}

/** A blank page in a fresh Chromium with every face loaded; throws when one fails. */
export async function openPage(): Promise<Page> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(`page error: ${e.message}`));
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
    ${FONT_HEAD}<style>@page { margin: 0 } body { margin: 0 }</style>
    </head><body></body></html>`);
  const loaded = await page.evaluate(async (faces) => {
    await Promise.all(
      faces.map((f) => document.fonts.load(`${f.weight} 20px "${f.family}"`, 'אבג abc')),
    );
    return [...document.fonts].map((f) => ({
      family: f.family,
      weight: f.weight,
      status: f.status,
    }));
  }, FACES);
  const missing = unloadedFaces(FACES, loaded);
  if (missing.length) {
    const names = missing.map((f) => `${f.family} ${f.weight}`).join(', ');
    throw new Error(`These fonts did not load: ${names}`);
  }
  return page;
}
