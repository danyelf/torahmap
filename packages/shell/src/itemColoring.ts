// Color computation for spatial items

import { type SpatialItem, type ItemColor, type Picture, sameItem } from '@torahmap/engine';
import { type Color, brighten } from '@torahmap/utils';
import type { Focus, OverlayPicture, ToolOnMap, Tools } from '@torahmap/kit/contracts/overlay.ts';
import type { ColorSource } from './scrollytelling/driver';
import { DIMMED_GRAY } from '@torahmap/kit/contracts/overlay.ts';
import { SEARCH_NON_MATCH_DIM } from './constants';

function brightenBands(color: ItemColor, factor: number): ItemColor {
  const one = (c: Color): Color => brighten(c, factor);
  return Array.isArray(color[0]) ? (color as Color[]).map(one) : one(color as Color);
}

/**
 * The map's colors from its two layers, search over overlay. `search` is null
 * with no search on and `overlay` null with no overlay; a null color is
 * painted its base color by fillDefaultColors.
 *
 * `nonMatchDim` is how much of the overlay color a non-match keeps when both
 * layers are on: `SEARCH_NON_MATCH_DIM` (the default) while
 * search leads, 1 while the overlay leads; it does nothing with search alone.
 * With both on, a square neither colors dims from its `base` color. With
 * search alone, a square it does not find keeps `keepsBase` of its base
 * color, or goes gray without it. Every match stands out, and so does every
 * square the overlay's `standout` marks; the overlay's `halo` passes through.
 */
export function combineLayers(
  count: number,
  search: readonly (ItemColor | null)[] | null,
  overlayPicture: OverlayPicture | null,
  base: (index: number) => ItemColor,
  nonMatchDim: number = SEARCH_NON_MATCH_DIM,
  keepsBase?: number,
): Picture<ItemColor | null> {
  const overlay = overlayPicture?.colors ?? null;
  const overlayStandout = overlayPicture?.standout;
  const overlayHalo = overlayPicture?.halo;
  const colors: (ItemColor | null)[] = new Array(count);
  const rings: (ItemColor | null)[] = new Array(count).fill(null);
  const standout: boolean[] | undefined = search || overlayStandout ? new Array(count) : undefined;

  for (let i = 0; i < count; i++) {
    const under = overlay?.[i] ?? null;
    const match = search?.[i] ?? null;
    if (standout) standout[i] = !!match || !!overlayStandout?.[i];
    if (!search) {
      colors[i] = under;
    } else if (!overlay) {
      colors[i] =
        match ?? (keepsBase === undefined ? DIMMED_GRAY : brightenBands(base(i), keepsBase));
    } else if (match) {
      colors[i] = under;
      rings[i] = match;
    } else {
      colors[i] = brightenBands(under ?? base(i), nonMatchDim);
    }
  }

  const picture: Picture<ItemColor | null> = search && overlay ? { colors, rings } : { colors };
  if (standout) picture.standout = standout;
  if (overlayHalo) picture.halo = [...overlayHalo];
  return picture;
}

/**
 * `picture` with every null color replaced by its square's base color, and
 * marked `uncolored` for the hover. A cross-fade needs them so a still-uncolored square blends from its
 * own color rather than mergePictures's placeholder for "nothing here".
 * With `baseRing`, a square the picture gives no ring takes its base ring, unless it stands out,
 * since a small square is all ring and would hide its color. With `baseRingsFade` those rings are
 * marked to fade as the squares shrink.
 */
export function fillDefaultColors(
  picture: Picture<ItemColor | null>,
  base: (index: number) => ItemColor,
  baseRing?: (index: number) => ItemColor | null,
  baseRingsFade = false,
): Picture<ItemColor> {
  const takesBaseRing = (i: number) => !picture.rings?.[i] && !picture.standout?.[i];
  return {
    ...picture,
    ...(baseRing && {
      rings: picture.colors.map(
        (_, i) => picture.rings?.[i] ?? (takesBaseRing(i) ? baseRing(i) : null),
      ),
      ...(baseRingsFade && {
        // A picture filled before has its base rings, marked already.
        fadingRings:
          picture.fadingRings ?? picture.colors.map((_, i) => takesBaseRing(i) && !!baseRing(i)),
      }),
    }),
    colors: picture.colors.map((c, i) => c ?? base(i)),
    uncolored: picture.colors.map((c) => c === null),
  };
}

/**
 * `picture` with each square `passageOf` names drawn as its passage's square: its color, its
 * ring and its stripes. The ring is the passage's color where it has none, so the square stays
 * solid when blended with one that has a ring.
 */
export function takePassageLook(
  picture: Picture<ItemColor>,
  passageOf: (index: number) => number | null,
): Picture<ItemColor> {
  const colors = [...picture.colors];
  const rings = picture.colors.map((_, i) => picture.rings?.[i] ?? null);
  const uncolored = picture.uncolored && [...picture.uncolored];
  const fadingRings = picture.fadingRings && [...picture.fadingRings];
  colors.forEach((_, i) => {
    const j = passageOf(i);
    if (j === null) return;
    colors[i] = picture.colors[j];
    rings[i] = picture.rings?.[j] ?? picture.colors[j];
    if (uncolored) uncolored[i] = uncolored[j];
    if (fadingRings) fadingRings[i] = fadingRings[j];
  });
  return {
    ...picture,
    colors,
    rings,
    ...(uncolored && { uncolored }),
    ...(fadingRings && { fadingRings }),
  };
}

/** The map's colors for the tools a view shows. The color arguments pass through to combineLayers. */
export function toolsPicture<T>(
  tools: Tools<T>,
  items: SpatialItem<T>[],
  focus: Focus<T>,
  base: (index: number) => ItemColor,
  nonMatchDim?: number,
  keepsBase?: number,
): Picture<ItemColor | null> {
  const pictureOf = (on: ToolOnMap<T> | null) =>
    on && on.tool.pictureFor({ items, settings: on.settings, data: on.data, focus });
  return combineLayers(
    items.length,
    pictureOf(tools.search)?.colors ?? null,
    pictureOf(tools.overlay),
    base,
    nonMatchDim,
    keepsBase,
  );
}

/**
 * Which color layer a move of the hovered or pinned square makes stale: a story
 * transition's blend (which ignores the pin), the settled overlay's colors if
 * they depend on what moved, or neither. A timed ease blends colors captured
 * when it began, so it recomputes nothing.
 */
export function layerToRecompute<T>(
  source: ColorSource,
  overlay: ToolOnMap<T> | null,
  before: Focus<T>,
  after: Focus<T>,
): 'blend' | 'overlay' | null {
  if (source === 'ease') return null;
  const hoverMoved = !sameItem(before.hovered, after.hovered);
  const pinMoved = !sameItem(before.pinned, after.pinned);
  if (source === 'blend') return hoverMoved ? 'blend' : null;
  if (!overlay) return null;
  const { tool, settings, data } = overlay;
  const stale =
    !sameItem(before.compared ?? null, after.compared ?? null) ||
    (hoverMoved && tool.hoverChangesPicture?.(before.hovered, after.hovered, settings, data)) ||
    (pinMoved && tool.pinChangesPicture?.(before.pinned, after.pinned, settings, data));
  return stale ? 'overlay' : null;
}
