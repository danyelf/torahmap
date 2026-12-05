// The numbers the docs print with {{value <name>}}, read from the code that sets them.

import { MAX_WORDS, MIN_WORDS } from '@torahmap/tanakh/overlays/echoes/data.ts';

export const DOCS_VALUES: ReadonlyMap<string, string> = new Map([
  ['echoes.minWords', String(MIN_WORDS)],
  ['echoes.maxWords', String(MAX_WORDS)],
]);
