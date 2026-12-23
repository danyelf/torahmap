import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { colorMark } from '@torahmap/search';
import type { SourcePart } from '../data.ts';
import { SOURCES_OVERLAY_ID } from '../dayLink.ts';
import type { SentenceItem } from '../layout.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

const PARTS: readonly SourcePart[] = ['torah', 'prophets', 'psalms', 'writings'];
const SWATCHES = swatches(
  ['#c2412d', '#2f6db5', '#e6a817', '#7a4fa3'],
  ['Torah', 'Prophets', 'Psalms', 'Other Writings'],
);

const overlay: Overlay<SentenceItem> = swatchOverlay(
  {
    id: SOURCES_OVERLAY_ID,
    name: 'Sources',
    description: 'The sentences that quote the Tanakh, by where the verse stands.',
  },
  SWATCHES,
  (item) => {
    const at = PARTS.findIndex((part) => part === item.square.sources?.[0].part);
    return at < 0 ? null : at;
  },
);

export const sourcesOverlay: typeof overlay = {
  ...overlay,
  // The words that quote each verse, marked as search marks a term, in the color of the verse's part.
  highlightItemText(item, text, language) {
    const fragment = document.createDocumentFragment();
    const sources = language === HEBREW ? (item.square.sources ?? []) : [];
    const stretches = sources
      .flatMap(({ part, words }) =>
        words.flatMap((start, i) => (i % 2 ? [] : [{ start, end: words[i + 1], part }])),
      )
      .sort((a, b) => a.start - b.start);
    const words = [...text.matchAll(/\S+/g)];
    let at = 0;
    for (const { start, end, part } of stretches) {
      const first = words[start];
      const last = words[end - 1];
      if (!first || !last) break;
      if (first.index < at) continue; // two verses' words meeting inside one word
      const color = SWATCHES[PARTS.indexOf(part)].color;
      const stop = last.index + last[0].length;
      fragment.append(text.slice(at, first.index), colorMark(text.slice(first.index, stop), color));
      at = stop;
    }
    fragment.append(text.slice(at));
    return fragment;
  },
};
