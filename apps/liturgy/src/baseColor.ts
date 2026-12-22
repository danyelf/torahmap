// A square's color while no tool colors it: a sentence in gray, a Torah reading dark with a dim ring.

import { brightnessJitter, hex, idHash, type Color } from '@torahmap/utils';
import type { SentenceItem } from './layout.ts';

export const BRIGHTNESS_JITTER = 0.18;
const SENTENCE = hex('#9aa3ad');
const READING = hex('#23272e');
export const READING_RING = hex('#454c56');

/** A square of a Torah reading, whose text the map does not hold. */
export const isReading = (item: SentenceItem): boolean => item.square.reading === true;

export const baseColor = (item: SentenceItem): Color =>
  isReading(item) ? READING : brightnessJitter(SENTENCE, idHash(item.id), BRIGHTNESS_JITTER);
