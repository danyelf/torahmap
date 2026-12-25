// A Tanakh link's view as pixels, through the map's own code from the link to the colors.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { buildItemGeometry } from '@torahmap/engine';
import type { UrlParamSpec, UrlState } from '@torahmap/link';
import { dataFor, requiredFiles, type Loaded } from '@torahmap/kit/data/files.ts';
import { fillDefaultColors, toolsPicture } from '@torahmap/shell/itemColoring.ts';
import { emptyTools, fromLink, shownTools } from '@torahmap/shell/tools.ts';
import { tanakhMap } from '@torahmap/tanakh/map.ts';
import { getAllOverlays, registerAllOverlays } from '@torahmap/tanakh/overlays/index.ts';
import type { TanakhOverlay } from '@torahmap/tanakh/overlays/tanakhTypes.ts';
import { searchTool } from '@torahmap/tanakh/search/index.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { CARD, wholeMap } from './camera.ts';
import { LABELS_FILE } from './labels.ts';
import { downsample, rasterize, rasterizeStubs, type Raster } from './raster.ts';

const DATA = join(import.meta.dirname, '../../public/data');
/** Drawn this many times larger, then averaged down, as a sharp screen's screenshot is. */
const SHARPNESS = 2;

const files = new Map<string, unknown>();
function load(paths: readonly string[]): Loaded {
  for (const path of paths)
    if (!files.has(path)) files.set(path, JSON.parse(readFileSync(join(DATA, path), 'utf8')));
  return files;
}

registerAllOverlays();
const { map, bounds } = tanakhMap(load([STRUCTURE_FILE]));
const camera = wholeMap(bounds);
const labels = PNG.sync.read(readFileSync(LABELS_FILE));
const tools = {
  search: searchTool,
  overlay: (id: string) => getAllOverlays().find((overlay) => overlay.id === id),
};

/** Each way of giving every parameter one of its allowed values. */
const combinations = (specs: readonly UrlParamSpec[]): Record<string, string>[] =>
  specs.reduce<Record<string, string>[]>(
    (sofar, { key, allowed }) =>
      sofar.flatMap((params) => (allowed ?? []).map((value) => ({ ...params, [key]: value }))),
    [{}],
  );

/** The parameters of every picture an overlay shows with nothing pinned. */
function linkParamsOf(overlay: TanakhOverlay): Record<string, string>[] {
  const data = dataFor(overlay, load(requiredFiles(overlay)));
  return overlay.linkPictures?.(data) ?? combinations(overlay.urlParams ?? []);
}

/** Every link that has a finished picture: an overlay, at one of its settings. */
export const pictureLinks = (): UrlState[] =>
  getAllOverlays().flatMap((overlay) =>
    linkParamsOf(overlay).map((overlayParams) => ({ overlay: overlay.id, overlayParams })),
  );

/** A raster under the map's names, as a PNG. */
function toPng({ width, height, rgb }: Raster): Buffer {
  const png = new PNG({ width, height });
  for (let p = 0; p < width * height; p++) {
    const over = labels.data[p * 4 + 3] / 255;
    for (let c = 0; c < 3; c++)
      png.data[p * 4 + c] = Math.round(
        labels.data[p * 4 + c] * over + rgb[p * 3 + c] * 255 * (1 - over),
      );
    png.data[p * 4 + 3] = 255;
  }
  return PNG.sync.write(png, { colorType: 2 });
}

/** The whole map as a link shows it with nothing pinned, as a PNG. */
export function drawLink(link: UrlState): Buffer {
  const overlay = link.overlay ? tools.overlay(link.overlay) : undefined;
  const loaded = load(overlay ? requiredFiles(overlay) : []);
  const { items, baseColor } = map;
  const base = items.map(baseColor);
  const shown = shownTools(fromLink(link, emptyTools(searchTool), tools), tools, loaded);
  const picture = fillDefaultColors(
    toolsPicture(shown, items, { hovered: null, pinned: null }, (i) => base[i]),
    (i) => base[i],
  );
  const geometry = buildItemGeometry(items, picture);
  const raster = rasterize(geometry, items.length, camera, CARD, SHARPNESS);
  if (shown.overlay) {
    const { tool, settings, data } = shown.overlay;
    const stubs = tool.pointersFor?.({ items, settings, data }) ?? [];
    rasterizeStubs(raster, stubs, camera, CARD, SHARPNESS);
  }
  return toPng(downsample(raster, SHARPNESS));
}
