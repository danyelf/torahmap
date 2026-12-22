// The commentators' colors in the References overlay.

import { type Color, hex } from '@torahmap/utils';
import type { COMMENTATORS } from '@torahmap/overlay-catalog';

export type Commentator = (typeof COMMENTATORS)[number];

// ColorBrewer's Set2. Each pair is two of its colors that sit well together
// in a square split between them.
const TEAL = hex('#66c2a5');
const ORANGE = hex('#fc8d62');
const BLUE = hex('#8da0cb');
const PINK = hex('#e78ac3');
const LIME = hex('#a6d854');

/** Where each commentator comments on a verse, and where they cite it while writing on another. */
export const COMMENTATOR_COLORS: Record<Commentator, { comments: Color; cites: Color }> = {
  'Rashi': { comments: TEAL, cites: ORANGE },
  'Ramban': { comments: ORANGE, cites: BLUE },
  'Ibn Ezra': { comments: BLUE, cites: LIME },
  'Radak': { comments: PINK, cites: TEAL },
  'Abarbanel': { comments: LIME, cites: PINK },
};
