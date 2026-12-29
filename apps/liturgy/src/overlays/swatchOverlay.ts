// An overlay that gives each square one of a few fixed colors, listed in its legend.

import type { PictureArgs } from '@torahmap/kit/contracts/overlay.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { brightnessJitter, colorToCss, hex, idHash, type Color } from '@torahmap/utils';
import { BRIGHTNESS_JITTER, isReading, plainColor } from '../baseColor.ts';
import type { SentenceItem } from '../layout.ts';
import { whenColor } from '../when.ts';

export interface Swatch {
  color: Color;
  name: string;
}

/** Entries from `#rrggbb` colors and the names they stand for, in order. */
export const swatches = (colors: readonly string[], names: readonly string[]): Swatch[] =>
  colors.map((color, i) => ({ color: hex(color), name: names[i] }));

/** `entryOf` is the index of a square's entry, or null to leave it uncolored; so is a reading square. */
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
        // null leaves a square its base color, so only one with a mark's color needs its gray given.
        return entry === null
          ? whenColor(item.square)
            ? plainColor(item)
            : null
          : brightnessJitter(entries[entry].color, idHash(item.id), BRIGHTNESS_JITTER);
      }),
    }),
    renderLegend(container: HTMLElement) {
      container.replaceChildren(...swatchList(entries));
    },
    summary: () => ({ swatches: [entries.map(({ color }) => ({ color: colorToCss(color) }))] }),
  };
}
