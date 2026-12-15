import { describe, it, expect, vi } from 'vitest';
import type { TanakhOverlay } from '@torahmap/tanakh/overlays/index.ts';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';
import { layerToRecompute } from '../packages/shell/src/itemColoring.ts';
import { createVerse, testOverlay } from '../apps/tanakh/test/helpers/fixtures.ts';

describe('itemColoring', () => {
  describe('layerToRecompute', () => {
    const recompute = (
      source: Parameters<typeof layerToRecompute>[0],
      overlay: Parameters<typeof layerToRecompute>[1],
      before: TanakhLayout | null,
      after: TanakhLayout | null,
    ) =>
      layerToRecompute(
        source,
        overlay,
        { hovered: before, pinned: null },
        { hovered: after, pinned: null },
      );
    const a = createVerse({ verse: 1 });
    const b = createVerse({ verse: 2 });
    const hoverSensitive = testOverlay({
      id: 'hover',
      name: 'Hover',
      hoverChangesPicture: () => true,
    });
    const hoverBlind = testOverlay({ id: 'plain', name: 'Plain' });

    it('re-blends mid-transition when the hovered verse changes', () => {
      expect(
        recompute('blend', { tool: hoverBlind, settings: undefined, data: undefined }, a, b),
      ).toBe('blend');
    });

    it('recomputes nothing during a timed ease, whose colors were captured when it began', () => {
      expect(
        recompute('ease', { tool: hoverSensitive, settings: undefined, data: undefined }, a, b),
      ).toBe(null);
    });

    it('asks the overlay about a pin when only the pin moved', () => {
      const pinSensitive = testOverlay({ id: 'pin', name: 'Pin', pinChangesPicture: () => true });
      const tool = { tool: pinSensitive, settings: undefined, data: undefined };
      const none = { hovered: null, pinned: null };
      expect(layerToRecompute('overlay', tool, none, { hovered: null, pinned: a })).toBe('overlay');
      expect(layerToRecompute('blend', tool, none, { hovered: null, pinned: a })).toBe(null);
      const hoverOnly = { tool: hoverSensitive, settings: undefined, data: undefined };
      expect(layerToRecompute('overlay', hoverOnly, none, { hovered: null, pinned: a })).toBe(null);
    });

    it('recomputes nothing when the hovered verse is unchanged, as on a pin', () => {
      expect(
        recompute('blend', { tool: hoverSensitive, settings: undefined, data: undefined }, a, a),
      ).toBe(null);
      expect(
        recompute('overlay', { tool: hoverSensitive, settings: undefined, data: undefined }, a, a),
      ).toBe(null);
    });

    it('recomputes the overlay when the square the pin is compared with changes', () => {
      const tool = { tool: hoverBlind, settings: undefined, data: undefined };
      const pinned = { hovered: null, pinned: a };
      expect(layerToRecompute('overlay', tool, pinned, { ...pinned, compared: b })).toBe('overlay');
      expect(
        layerToRecompute('overlay', tool, { ...pinned, compared: b }, { ...pinned, compared: b }),
      ).toBe(null);
    });

    it('recomputes nothing when the hover moves to another copy of the same square', () => {
      expect(
        recompute(
          'blend',
          { tool: hoverSensitive, settings: undefined, data: undefined },
          a,
          createVerse({ verse: 1 }),
        ),
      ).toBe(null);
    });

    it('recomputes a settled overlay only when its colors depend on the hover', () => {
      expect(
        recompute('overlay', { tool: hoverSensitive, settings: undefined, data: undefined }, a, b),
      ).toBe('overlay');
      expect(
        recompute('overlay', { tool: hoverBlind, settings: undefined, data: undefined }, a, b),
      ).toBe(null);
      expect(recompute('overlay', null, a, b)).toBe(null);
    });

    it('hands the overlay the settings and data to judge the hover by', () => {
      const hoverChangesPicture = vi.fn().mockReturnValue(false);
      const overlay: TanakhOverlay = { ...hoverBlind, hoverChangesPicture };

      recompute('overlay', { tool: overlay, settings: 'settings', data: 'data' }, a, b);

      expect(hoverChangesPicture).toHaveBeenCalledWith(a, b, 'settings', 'data');
    });
  });
});
