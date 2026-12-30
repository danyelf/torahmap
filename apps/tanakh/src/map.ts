import { cameraToFitFromRight, type Bounds } from '@torahmap/engine';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { reportError } from '@torahmap/kit/data/report.ts';
import { createMapLabels, sectionLabelReach } from '@torahmap/kit/labels/mapLabels.ts';
import type { Loaded } from '@torahmap/kit/data/files.ts';
import type { OpenText } from '@torahmap/kit/contracts/text.ts';
import { computeLayout, getLayoutBounds } from './layout.ts';
import { SECTION_NAMES, SECTION_SIZE, bookBoxes } from './labels.ts';
import { createMapTitle, updateMapTitlePosition } from './mapTitle.ts';
import { structureFrom } from './verseTexts.ts';
import { initBookData } from './books.ts';
import { getDefaultColor } from './baseColor.ts';
import type { Book, TanakhLayout } from './types.ts';
import type { Color } from '@torahmap/utils';

/** The Tanakh's squares and what draws them, with its books and their sections for the rest of the
 *  text. */
export function tanakhMap(loaded: Loaded): {
  data: ReturnType<typeof structureFrom>;
  sections: Map<string, Book['section']>;
  bounds: Bounds;
  map: Pick<OpenText<TanakhLayout>, 'items' | 'startCamera' | 'labels'> & {
    baseColor(item: TanakhLayout, index: number): Color;
  };
} {
  const data = structureFrom(loaded);
  initBookData(data);
  const sections = new Map(data.books.map((b) => [b.name, b.section]));
  const items = computeLayout(data, (message) => reportError('layout', message));
  const bounds = getLayoutBounds(items);

  return {
    data,
    sections,
    bounds,
    map: {
      items,

      startCamera(viewport) {
        // The section labels stand to the right of the map.
        const width = bounds.width + sectionLabelReach(SECTION_SIZE);
        const box = { minX: 0, minY: 0, maxX: width, maxY: bounds.height };
        return cameraToFitFromRight(box, viewport, LINK_KEYS.zoom);
      },

      baseColor: (_, i) => getDefaultColor(i),

      labels(container) {
        const moveNames = createMapLabels(bookBoxes(items, data.books), container, {
          sectionNames: SECTION_NAMES,
          sectionSize: SECTION_SIZE,
        });
        const mapTitle = createMapTitle(items, container, (book) => sections.get(book) === 'torah');
        return (offset, zoom) => {
          moveNames(offset, zoom);
          updateMapTitlePosition(mapTitle, offset, zoom);
        };
      },
    },
  };
}
