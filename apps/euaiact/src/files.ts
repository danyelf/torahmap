import type { TextFiles } from '@torahmap/kit/contracts/text.ts';
import { STRUCTURE_FILE, TEXTS_FILE } from './data.ts';
import type { ActItem } from './layout.ts';

export const euaiactFiles: TextFiles<ActItem> = {
  first: [STRUCTURE_FILE],
  popup: () => TEXTS_FILE,
};
