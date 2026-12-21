import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { colorMark } from '@torahmap/search';
import type { SourcePart } from '../data.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

const PARTS: readonly SourcePart[] = ['torah', 'prophets', 'psalms', 'writings'];
const SWATCHES = swatches(
  ['#c2412d', '#2f6db5', '#e6a817', '#7a4fa3'],
  ['Torah', 'Prophets', 'Psalms', 'Other Writings'],
);

const overlay = swatchOverlay(
  {
    id: 'sources',
    name: 'Sources',
    description: 'The sentences that quote the Tanakh, by where the verse stands.',
  },
  SWATCHES,
  (item) => {
    const at = PARTS.findIndex((part) => part === item.square.source?.part);
    return at < 0 ? null : at;
  },
);

export const sourcesOverlay: typeof overlay = {
  ...overlay,
  // The words that quote the verse, marked as search marks a term, in the color of the verse's part.
  highlightItemText(item, text, language) {
    const fragment = document.createDocumentFragment();
    const source = item.square.source;
    const stretches = language === HEBREW && source ? source.words : [];
    const words = [...text.matchAll(/\S+/g)];
    let at = 0;
    for (let i = 0; i + 1 < stretches.length; i += 2) {
      const first = words[stretches[i]];
      const last = words[stretches[i + 1] - 1];
      if (!first || !last) break;
      const end = last.index + last[0].length;
      const color = SWATCHES[PARTS.indexOf(source!.part)].color;
      fragment.append(text.slice(at, first.index), colorMark(text.slice(first.index, end), color));
      at = end;
    }
    fragment.append(text.slice(at));
    return fragment;
  },
};
