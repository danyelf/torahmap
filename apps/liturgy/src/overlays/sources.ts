import type { SourcePart } from '../data.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

const PARTS: readonly SourcePart[] = ['torah', 'prophets', 'psalms', 'writings'];

export const sourcesOverlay = swatchOverlay(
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
