// Paints links to any text with the painter build/link-pictures/ uses, going only through what
// every text gives the shell (MapText). Writes <out>/<name>.png, with no names or title on it.
//
//   pnpm exec tsx --import ./build/no-page.ts experiments/link-pictures-other-texts/paint.mts <out>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { buildItemGeometry } from '@torahmap/engine';
import { readLink } from '@torahmap/link';
import { optionalFiles, requiredFiles, type Loaded } from '@torahmap/kit/data/files.ts';
import { CARD } from '@torahmap/kit/contracts/page.ts';
import type { MapText } from '@torahmap/kit/contracts/text.ts';
import { fillDefaultColors, toolsPicture } from '@torahmap/shell/itemColoring.ts';
import { emptyTools, fromLink, shownTools } from '@torahmap/shell/tools.ts';
import { talmudText } from '../../apps/talmud/src/text.ts';
import { euaiactText } from '../../apps/euaiact/src/text.ts';
import { downsample, rasterize, rasterizeStubs } from '../../build/link-pictures/raster.ts';
import { LINKS } from './links.mts';

const SHARPNESS = 2;
const files = new Map<string, unknown>();
function load(paths: readonly string[]): Loaded {
  for (const path of paths)
    if (!files.has(path))
      files.set(path, JSON.parse(readFileSync(join('public/data', path), 'utf8')));
  return files;
}
const TEXTS: Record<string, MapText<any, any>> = { talmud: talmudText, euaiact: euaiactText };
const opened = new Map<string, any>();

for (const { name, text, query } of LINKS) {
  const map = TEXTS[text];
  if (!opened.has(text)) opened.set(text, map.open(load(map.files.first)));
  const open = opened.get(text);
  const { items } = open;
  const tools = {
    search: open.search,
    overlay: (id: string) => open.overlays.find((o: any) => o.id === id),
  };
  const link = readLink(query, map.link);
  const overlay = link.overlay ? tools.overlay(link.overlay) : undefined;
  const searched = link.searchParams?.search
    ? [...requiredFiles(open.search), ...optionalFiles(open.search)]
    : [];
  load([...(overlay ? requiredFiles(overlay) : []), ...searched]);

  const start = performance.now();
  const base = items.map(open.baseColor);
  const shown = shownTools(
    fromLink(link, emptyTools(open.search), tools as any),
    tools as any,
    files,
  );
  const colored = performance.now();
  const picture = fillDefaultColors(
    toolsPicture(shown as any, items, { hovered: null, pinned: null }, (i) => base[i]) as any,
    (i) => base[i],
  );
  const pictured = performance.now();
  const camera = open.startCamera(CARD);
  const raster = rasterize(
    buildItemGeometry(items, picture as any),
    items.length,
    camera,
    CARD,
    SHARPNESS,
  );
  if (shown.overlay) {
    const { tool, settings, data } = shown.overlay as any;
    rasterizeStubs(
      raster,
      tool.pointersFor?.({ items, settings, data }) ?? [],
      camera,
      CARD,
      SHARPNESS,
    );
  }
  const { width, height, rgb } = downsample(raster, SHARPNESS);
  const png = new PNG({ width, height });
  for (let p = 0; p < width * height; p++) {
    for (let c = 0; c < 3; c++) png.data[p * 4 + c] = Math.round(rgb[p * 3 + c] * 255);
    png.data[p * 4 + 3] = 255;
  }
  const bytes = PNG.sync.write(png, { colorType: 2 });
  writeFileSync(join(process.argv[2], `${name}.png`), bytes);
  const ms = (a: number, b: number) => (b - a).toFixed(0);
  console.log(
    `${name}: ${items.length} squares, a square is ${(items[0].size * camera.zoom).toFixed(2)}px; ` +
      `tools ${ms(start, colored)}ms, colors ${ms(colored, pictured)}ms, paint ${ms(pictured, performance.now())}ms, ${(bytes.length / 1024).toFixed(0)}KB`,
  );
}
