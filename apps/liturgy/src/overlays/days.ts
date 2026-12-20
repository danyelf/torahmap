import { swatches, swatchOverlay } from './swatchOverlay.ts';

export const daysOverlay = swatchOverlay(
  {
    id: 'days',
    name: 'Days',
    description: 'On how many of the five days each sentence is said.',
  },
  swatches(
    ['#c9ced4', '#b5e0cc', '#6cc3a0', '#1b9e77', '#0b5a43'],
    [
      'Only on this day',
      'On 2 of the days',
      'On 3 of the days',
      'On 4 of the days',
      'On every day',
    ],
  ),
  (item) => Math.min(item.square.days, 5) - 1,
);
