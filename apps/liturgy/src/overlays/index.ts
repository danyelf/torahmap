import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { SentenceItem } from '../layout.ts';
import { daysOverlay } from './days.ts';
import { repeatsOverlay } from './repeats.ts';
import { sourcesOverlay } from './sources.ts';

export const SOURCES_OVERLAY_ID = sourcesOverlay.id;

export const LITURGY_OVERLAYS: Overlay<SentenceItem>[] = [
  repeatsOverlay,
  sourcesOverlay,
  daysOverlay,
];
