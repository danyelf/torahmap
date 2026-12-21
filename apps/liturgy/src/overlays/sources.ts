import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { markRanges } from '@torahmap/kit/text/marks.ts';
import type { SourcePart } from '../data.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

const PARTS: readonly SourcePart[] = ['torah', 'prophets', 'psalms', 'writings'];

const QUOTED = 'quoted-words';

const overlay = swatchOverlay(
  {
    id: 'sources',
    name: 'Sources',
    description: 'The sentences that quote the Tanakh, by where the verse stands.',
  },
  swatches(
    ['#c2412d', '#2f6db5', '#e6a817', '#7a4fa3'],
    ['Torah', 'Prophets', 'Psalms', 'Other Writings'],
  ),
  (item) => {
    const at = PARTS.findIndex((part) => part === item.square.source?.part);
    return at < 0 ? null : at;
  },
);

export const sourcesOverlay: typeof overlay = {
  ...overlay,
  // The words that quote the verse, each stretch marked whole.
  highlightItemText(item, text, language) {
    const stretches = language === HEBREW ? (item.square.source?.words ?? []) : [];
    const words = [...text.matchAll(/\S+/g)];
    const ranges = stretches.flatMap((first, i) =>
      i % 2 || !words[stretches[i + 1] - 1]
        ? []
        : [
            {
              start: words[first].index,
              end: words[stretches[i + 1] - 1].index + words[stretches[i + 1] - 1][0].length,
              mark: QUOTED,
            },
          ],
    );
    return markRanges(text, ranges);
  },
};
