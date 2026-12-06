// The numbers the docs print with {{value <name>}}, read from the code that sets them.

import { MAX_TERMS } from '@torahmap/search/terms.ts';
import { MAX_PICKS } from '@torahmap/shell/overlays/picks.ts';
import { MAX_WORDS, MIN_WORDS } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { RARITY_THRESHOLDS } from '@torahmap/tanakh/overlays/trop/marks.ts';
import { WRAP_THRESHOLD } from '@torahmap/tanakh/layout.ts';

export const DOCS_VALUES: ReadonlyMap<string, string> = new Map([
  ['echoes.minWords', String(MIN_WORDS)],
  ['echoes.maxWords', String(MAX_WORDS)],
  ['layout.wrapVerses', String(WRAP_THRESHOLD)],
  ['rabbis.maxPicks', String(MAX_PICKS)],
  ['search.maxTerms', String(MAX_TERMS)],
  ['trop.rareBelow', RARITY_THRESHOLDS.RARE.toLocaleString('en-US')],
]);
