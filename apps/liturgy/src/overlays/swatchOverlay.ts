// An overlay that gives each square one of a few fixed colors, listed in its legend.

import type { Overlay, PictureArgs } from '@torahmap/kit/contracts/overlay.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { brightnessJitter, colorToCss, hex, idHash, type Color } from '@torahmap/utils';
import { BRIGHTNESS_JITTER, isReading } from '../baseColor.ts';
import type { SentenceItem } from '../layout.ts';

export interface Swatch {
  color: Color;
  name: string;
}

/** Entries from `#rrggbb` colors and the names they stand for, in order. */
export const swatches = (colors: readonly string[], names: readonly string[]): Swatch[] =>
  colors.map((color, i) => ({ color: hex(color), name: names[i] }));

/** `entryOf` is the index of a square's entry, or null to leave it its base color; so is a reading square. */
export function swatchOverlay<D = unknown>(
  about: { id: string; name: string; description: string },
  entries: readonly Swatch[],
  entryOf: (item: SentenceItem, data: D) => number | null,
) {
  return {
    ...about,
    pictureFor: ({ items, data }: PictureArgs<SentenceItem, unknown, D>) => ({
      colors: items.map((item) => {
        const entry = isReading(item) ? null : entryOf(item, data);
        return entry === null
          ? null
          : brightnessJitter(entries[entry].color, idHash(item.id), BRIGHTNESS_JITTER);
      }),
    }),
    renderLegend(container: HTMLElement) {
      container.replaceChildren(...swatchList(entries));
    },
    summary: () => ({ swatches: [entries.map(({ color }) => ({ color: colorToCss(color) }))] }),
  };
}

/**
 * A swatch overlay over a count from 1 up: one entry a count, the last for that count or more. A
 * square with no count keeps its base color.
 */
export function countOverlay(
  about: { id: string; name: string; description: string },
  entries: readonly Swatch[],
  countOf: (item: SentenceItem) => number | undefined,
): Overlay<SentenceItem> {
  return swatchOverlay(about, entries, (item) => {
    const count = countOf(item);
    return count === undefined ? null : Math.min(count, entries.length) - 1;
  });
}
