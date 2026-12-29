import type { TanakhOverlay } from './tanakhTypes.ts';
import { registerOverlay, clearOverlays } from './registry.ts';
import { referencesOverlay } from './references.ts';
import { liturgyOverlay } from './liturgy.ts';
import { talmudOverlay } from './talmud.ts';
import { tropOverlay } from './trop.ts';
import { haftarahOverlay } from './haftarah.ts';
import { verseLengthOverlay } from './verse-length.ts';
import { echoesOverlay } from './echoes.ts';
import { textDatingOverlay } from './text-dating.ts';
import { OVERLAYS, type OverlayId } from '@torahmap/overlay-catalog';

export type { TanakhOverlay, TanakhTool } from './tanakhTypes.ts';
export { registerOverlay, getOverlay, getAllOverlays } from './registry.ts';

// The catalog decides which overlays the menu offers and in what order; this
// supplies the drawing code for each.
const IMPLEMENTATIONS: Record<OverlayId, TanakhOverlay> = {
  references: referencesOverlay,
  liturgy: liturgyOverlay,
  talmud: talmudOverlay,
  trop: tropOverlay,
  haftarah: haftarahOverlay,
  'verse-length': verseLengthOverlay,
  echoes: echoesOverlay,
  'text-dating': textDatingOverlay,
};

// Lives here rather than in the Tanakh's text so a test can put the app's real
// overlays in the registry the same way the app does.
export function registerAllOverlays(): void {
  clearOverlays();
  OVERLAYS.forEach(({ id }) => registerOverlay(IMPLEMENTATIONS[id]));
}
