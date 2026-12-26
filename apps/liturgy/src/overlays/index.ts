import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { DaySlug } from '../days.ts';
import type { SentenceItem } from '../layout.ts';
import { daysOverlay } from './days.ts';
import { repeatsOverlay } from './repeats.ts';
import { sourcesOverlay } from './sources.ts';

/** The overlays on `day`'s map, whose links name a square by `squareKey`. */
export const liturgyOverlays = (day: DaySlug, squareKey: string): Overlay<SentenceItem>[] => [
  repeatsOverlay,
  sourcesOverlay(day),
  daysOverlay(day, squareKey),
];
