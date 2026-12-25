// Writes the wall prints: pnpm print [--marks] [--link <site link>]. Output goes to
// scripts/print/out/, as SVG (for Figma), vector PDF, and 300 dpi PNG.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import type { Page } from 'playwright';
import { draw } from './draw.ts';
import { openPage } from './fonts.ts';
import type { DrawResult, ProofInput, SheetInput } from './types.ts';
import { FIVE_NAMES_LINK, haftarahSheet, loadStructure, proofInput, searchSheet } from './views.ts';

const OUT = 'scripts/print/out';

// The site's loaders fetch from the site root; serve public/ from disk, as
// scripts/search/click-resolution-report.ts does.
const publicDir = normalize('public');
globalThis.fetch = (async (input: RequestInfo | URL): Promise<Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = normalize(
    join(publicDir, decodeURIComponent(url.replace(/^[a-z]+:\/\/[^/]+/i, '').split(/[?#]/)[0])),
  );
  if (!path.startsWith(publicDir) || !existsSync(path)) {
    return new Response(null, { status: 404 });
  }
  return new Response(readFileSync(path, 'utf8'), { status: 200 });
}) as typeof fetch;

async function write(
  page: Page,
  name: string,
  input: SheetInput | ProofInput,
): Promise<DrawResult> {
  const result = await page.evaluate(draw, input);
  for (const entry of result.overflows) {
    console.warn(`${name}: key entry wider than its column: ${entry}`);
  }
  const svgFile = (svg: string) => `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
  writeFileSync(join(OUT, `${name}.svg`), svgFile(result.svg));
  if (result.figmaSvg) writeFileSync(join(OUT, `${name}.figma.svg`), svgFile(result.figmaSvg));
  await page.pdf({
    path: join(OUT, `${name}.pdf`),
    width: `${result.width / 72}in`,
    height: `${result.height / 72}in`,
    printBackground: true,
  });
  execFileSync('pdftoppm', [
    '-r',
    '300',
    '-png',
    '-singlefile',
    join(OUT, `${name}.pdf`),
    join(OUT, name),
  ]);
  console.log(`${name}: ${(result.width / 72).toFixed(3)} × ${(result.height / 72).toFixed(3)} in`);
  return result;
}

const args = process.argv.slice(2);
const marks = args.includes('--marks');
const link = args.includes('--link') ? args[args.indexOf('--link') + 1] : undefined;
if (args.includes('--link') && !link?.startsWith('http')) {
  throw new Error('--link takes a site link: pnpm print --link <site link>');
}
mkdirSync(OUT, { recursive: true });
const structure = loadStructure();
const page = await openPage();
try {
  if (link) {
    // A search of the reader's own: its sheet alone, as the proof's patches are of the five names.
    await write(page, 'search', await searchSheet(structure, link, marks));
  } else {
    const haftarah = await haftarahSheet(structure, marks);
    const search = await searchSheet(structure, FIVE_NAMES_LINK, marks);
    const drawn = await write(page, 'haftarah', haftarah);
    await write(page, 'search', search);
    await write(page, 'proof', proofInput(haftarah, search, drawn.scale, structure));
  }
} finally {
  await page.context().browser()?.close();
}
