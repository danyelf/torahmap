import type { TextFiles } from '@torahmap/kit/contracts/text.ts';
import { structureFile, textsFile } from './data.ts';
import type { DaySlug } from './days.ts';
import type { SentenceItem } from './layout.ts';

export const liturgyFiles = (day: DaySlug): TextFiles<SentenceItem> => ({
  first: [structureFile(day)],
  timed: textsFile(day),
  popup: () => textsFile(day),
});
