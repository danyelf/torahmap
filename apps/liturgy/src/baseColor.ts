// A square's color while no tool colors it: a sentence in gray, or its mark's color if it is said
// on only some days; a Torah reading dark with a dim ring.

import { brightnessJitter, hex, idHash, type Color } from '@torahmap/utils';
import type { SentenceItem } from './layout.ts';
import { whenColor } from './when.ts';

export const BRIGHTNESS_JITTER = 0.18;
const SENTENCE = hex('#9aa3ad');
const READING = hex('#23272e');
export const READING_RING = hex('#454c56');

/** A square of a Torah reading, whose text the map does not hold. */
export const isReading = (item: SentenceItem): boolean => item.square.reading === true;

const jittered = (item: SentenceItem, color: Color): Color =>
  brightnessJitter(color, idHash(item.id), BRIGHTNESS_JITTER);

/** A square an overlay leaves uncolored: gray, since a mark's gold is nearly the Psalms' in Sources. */
export const plainColor = (item: SentenceItem): Color =>
  isReading(item) ? READING : jittered(item, SENTENCE);

export const baseColor = (item: SentenceItem): Color => {
  const mark = isReading(item) ? undefined : whenColor(item.square);
  return mark ? jittered(item, mark) : plainColor(item);
};
