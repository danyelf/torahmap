import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { SentenceItem } from '../layout.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

export const repeatsOverlay: Overlay<SentenceItem> = swatchOverlay(
  {
    id: 'repeats',
    name: 'Repeats',
    description: 'How many times the day says each sentence.',
  },
  swatches(
    ['#c9ced4', '#e6c229', '#e8833a', '#c2257a', '#5b2a86'],
    ['Said once that day', 'Twice', '3 times', '4 times', '5 or more'],
  ),
  ({ square }) => (square.repeats === undefined ? null : square.repeats - 1),
);
