import type { Color } from '@torahmap/utils';
import { describe, it, expect, vi } from 'vitest';
import {
  combineLayers,
  fillDefaultColors,
  takePassageLook,
  toolsPicture,
} from '../packages/shell/src/itemColoring.ts';
import { getDefaultColor } from '../apps/tanakh/src/baseColor.ts';
import { DIMMED_GRAY } from '../packages/kit/src/contracts/overlay.ts';
import { SEARCH_NON_MATCH_DIM } from '../packages/shell/src/constants.ts';
import { createVerse, testOverlay } from '../apps/tanakh/test/helpers/fixtures.ts';

const CYAN: Color = [0.1, 0.7, 0.8];
const ORANGE: Color = [1, 0.5, 0];
const RED: Color = [1, 0, 0];
const BLUE: Color = [0, 0, 1];
const DIM = SEARCH_NON_MATCH_DIM;
const scaled = (c: Color, f: number): Color => [c[0] * f, c[1] * f, c[2] * f];
// What search alone has always drawn a verse it does not match as.
const ALONE = DIMMED_GRAY[0];

describe('combineLayers', () => {
  describe('with no search', () => {
    it('passes the overlay through untouched, with no rings', () => {
      const overlay = [RED, null, [RED, BLUE] as Color[]];
      expect(combineLayers(3, null, { colors: overlay }, getDefaultColor)).toEqual({
        colors: overlay,
      });
    });

    it('leaves every verse gray with no overlay either', () => {
      expect(combineLayers(2, null, null, getDefaultColor)).toEqual({ colors: [null, null] });
    });
  });

  describe('search alone', () => {
    it('fills a match with its search color', () => {
      expect(combineLayers(1, [CYAN], null, getDefaultColor).colors[0]).toEqual(CYAN);
    });

    it('dims a verse it does not match to the gray search alone has always used', () => {
      expect(combineLayers(1, [null], null, getDefaultColor).colors[0]).toEqual([
        ALONE,
        ALONE,
        ALONE,
      ]);
    });

    it('keeps as much of a square’s base color as the text asks', () => {
      const base = (i: number): Color => (i === 0 ? RED : BLUE);
      expect(combineLayers(2, [null, CYAN], null, base, DIM, 0.6).colors).toEqual([
        scaled(RED, 0.6),
        CYAN,
      ]);
    });

    it('draws no rings', () => {
      expect(combineLayers(1, [CYAN], null, getDefaultColor).rings).toBeUndefined();
    });
  });

  describe('search over an overlay', () => {
    it('rings a match in its search color around the overlay color', () => {
      const { colors, rings } = combineLayers(1, [CYAN], { colors: [RED] }, getDefaultColor);
      expect(colors[0]).toEqual(RED);
      expect(rings![0]).toEqual(CYAN);
    });

    it('leaves the hole gray where the overlay has no color for the match', () => {
      const { colors, rings } = combineLayers(1, [CYAN], { colors: [null] }, getDefaultColor);
      expect(colors[0]).toBeNull();
      expect(rings![0]).toEqual(CYAN);
    });

    it('splits the ring of a verse several words match', () => {
      expect(
        combineLayers(1, [[CYAN, ORANGE]], { colors: [RED] }, getDefaultColor).rings![0],
      ).toEqual([CYAN, ORANGE]);
    });

    it('dims a verse it does not match, and gives it no ring', () => {
      const { colors, rings } = combineLayers(1, [null], { colors: [RED] }, getDefaultColor);
      expect(colors[0]).toEqual(scaled(RED, DIM));
      expect(rings![0]).toBeNull();
    });

    it('dims each stripe of a verse the overlay splits', () => {
      expect(
        combineLayers(1, [null], { colors: [[RED, BLUE]] }, getDefaultColor).colors[0],
      ).toEqual([scaled(RED, DIM), scaled(BLUE, DIM)]);
    });

    it('dims the gray of a verse the overlay leaves uncolored', () => {
      expect(combineLayers(1, [null], { colors: [null] }, getDefaultColor).colors[0]).toEqual(
        scaled(getDefaultColor(0), DIM),
      );
    });

    it("dims the text's base color of a square the overlay leaves uncolored", () => {
      expect(combineLayers(1, [null], { colors: [null] }, () => BLUE, DIM).colors[0]).toEqual(
        scaled(BLUE, DIM),
      );
    });

    it('dims every verse when the search matches nothing', () => {
      const { colors, rings } = combineLayers(
        2,
        [null, null],
        { colors: [RED, BLUE] },
        getDefaultColor,
      );
      expect(colors).toEqual([scaled(RED, DIM), scaled(BLUE, DIM)]);
      expect(rings).toEqual([null, null]);
    });
  });

  describe('with the overlay in front', () => {
    it('leaves a non-match at the overlay color, full strength', () => {
      const { colors, rings } = combineLayers(1, [null], { colors: [RED] }, getDefaultColor, 1);
      expect(colors[0]).toEqual(RED);
      expect(rings![0]).toBeNull();
    });

    it('still rings a match', () => {
      const { colors, rings } = combineLayers(1, [CYAN], { colors: [RED] }, getDefaultColor, 1);
      expect(colors[0]).toEqual(RED);
      expect(rings![0]).toEqual(CYAN);
    });

    it('leaves the default gray undimmed where the overlay has no color', () => {
      expect(combineLayers(1, [null], { colors: [null] }, getDefaultColor, 1).colors[0]).toEqual(
        getDefaultColor(0),
      );
    });
  });

  describe('standouts', () => {
    it('makes every match stand out with search alone', () => {
      expect(combineLayers(2, [CYAN, null], null, getDefaultColor).standout).toEqual([true, false]);
    });

    it('makes every match stand out over an overlay', () => {
      const { standout } = combineLayers(2, [null, CYAN], { colors: [RED, RED] }, getDefaultColor);
      expect(standout).toEqual([false, true]);
    });

    it('makes nothing stand out with no search', () => {
      expect(combineLayers(1, null, { colors: [RED] }, getDefaultColor).standout).toBeUndefined();
    });

    it('makes the squares the overlay marks stand out', () => {
      const { standout } = combineLayers(
        2,
        null,
        { colors: [RED, RED], standout: [false, true] },
        getDefaultColor,
      );
      expect(standout).toEqual([false, true]);
    });

    it('makes a search match and an overlay standout both stand out', () => {
      const { standout } = combineLayers(
        3,
        [CYAN, null, null],
        { colors: [RED, RED, RED], standout: [false, true, false] },
        getDefaultColor,
      );
      expect(standout).toEqual([true, true, false]);
    });

    it('carries the overlay’s halos, and none when it asks for none', () => {
      const withHalo = combineLayers(
        2,
        null,
        { colors: [RED, RED], standout: [true, true], halo: [false, true] },
        getDefaultColor,
      );
      expect(withHalo.halo).toEqual([false, true]);
      expect(combineLayers(1, null, { colors: [RED] }, getDefaultColor).halo).toBeUndefined();
    });
  });
});

describe('fillDefaultColors', () => {
  it('replaces a null color with the verse default, leaving others untouched', () => {
    const picture = fillDefaultColors({ colors: [RED, null, BLUE] }, getDefaultColor);
    expect(picture.colors).toEqual([RED, getDefaultColor(1), BLUE]);
  });

  it("fills a null color with the text's base color when it gives one", () => {
    const picture = fillDefaultColors({ colors: [RED, null] }, () => BLUE);
    expect(picture.colors).toEqual([RED, BLUE]);
    expect(picture.uncolored).toEqual([false, true]);
  });

  it('marks the verses it filled as uncolored', () => {
    expect(fillDefaultColors({ colors: [RED, null] }, getDefaultColor).uncolored).toEqual([
      false,
      true,
    ]);
  });

  it('carries growth and rings through unchanged', () => {
    const picture = fillDefaultColors(
      { colors: [null], growth: [0.5], rings: [CYAN] },
      getDefaultColor,
    );
    expect(picture.growth).toEqual([0.5]);
    expect(picture.rings).toEqual([CYAN]);
  });

  it("rings a square in the text's base ring where the picture gives it none", () => {
    const picture = fillDefaultColors(
      { colors: [null, RED, null], rings: [null, null, CYAN] },
      getDefaultColor,
      (i) => (i === 1 ? null : ORANGE),
    );
    expect(picture.rings).toEqual([ORANGE, null, CYAN]);
  });

  it('gives a square that stands out no base ring, so its color shows', () => {
    const picture = fillDefaultColors(
      { colors: [RED, RED], standout: [true, false] },
      getDefaultColor,
      () => ORANGE,
    );
    expect(picture.rings).toEqual([null, ORANGE]);
  });

  it('gives a picture with no rings the base rings', () => {
    const picture = fillDefaultColors({ colors: [null, RED] }, getDefaultColor, () => ORANGE);
    expect(picture.rings).toEqual([ORANGE, ORANGE]);
  });
});

describe('toolsPicture', () => {
  it('hands the overlay the hovered and the pinned square', () => {
    const items = [createVerse({ verse: 1 }), createVerse({ verse: 2 })];
    const focus = { hovered: items[0], pinned: items[1] };
    const pictureFor = vi.fn(() => ({ colors: [RED, RED] }));
    const overlay = testOverlay({ id: 'o', name: 'O', pictureFor });

    toolsPicture(
      { overlay: { tool: overlay, settings: 'settings', data: 'data' }, search: null },
      items,
      focus,
      getDefaultColor,
    );

    const args = { items, settings: 'settings', data: 'data', focus };
    expect(pictureFor).toHaveBeenCalledWith(args);
  });

  it('asks each tool for its colors and combines them, search over overlay', () => {
    const overlay = testOverlay({
      id: 'o',
      name: 'O',
      pictureFor: ({ items }) => ({ colors: items.map(() => RED) }),
    });
    const search = testOverlay({
      id: 's',
      name: 'S',
      pictureFor: ({ items }) => ({ colors: items.map((v) => (v.verse === 1 ? CYAN : null)) }),
    });
    const items = [createVerse({ verse: 1 }), createVerse({ verse: 2 })];

    const picture = toolsPicture(
      {
        overlay: { tool: overlay, settings: undefined, data: undefined },
        search: { tool: search, settings: undefined, data: undefined },
      },
      items,
      { hovered: null, pinned: null },
      getDefaultColor,
    );

    expect(picture.colors).toEqual([RED, scaled(RED, DIM)]);
    expect(picture.rings).toEqual([CYAN, null]);
  });

  it('asks the overlay which of its squares stand out and keep a halo', () => {
    const overlay = testOverlay({
      id: 'o',
      name: 'O',
      pictureFor: ({ items }) => ({
        colors: items.map(() => RED),
        standout: items.map((v) => v.verse === 2),
        halo: items.map((v) => v.verse === 2),
      }),
    });
    const items = [createVerse({ verse: 1 }), createVerse({ verse: 2 })];

    const picture = toolsPicture(
      { overlay: { tool: overlay, settings: undefined, data: undefined }, search: null },
      items,
      { hovered: null, pinned: null },
      getDefaultColor,
    );

    expect(picture.standout).toEqual([false, true]);
    expect(picture.halo).toEqual([false, true]);
  });

  it('passes a non-match dim through to combineLayers', () => {
    const overlay = testOverlay({
      id: 'o',
      name: 'O',
      pictureFor: ({ items }) => ({ colors: items.map(() => RED) }),
    });
    const search = testOverlay({ id: 's', name: 'S' });
    const items = [createVerse({ verse: 1 })];

    const picture = toolsPicture(
      {
        overlay: { tool: overlay, settings: undefined, data: undefined },
        search: { tool: search, settings: undefined, data: undefined },
      },
      items,
      { hovered: null, pinned: null },
      getDefaultColor,
      1,
    );

    expect(picture.colors).toEqual([RED]);
  });
});

describe('fading base rings', () => {
  it('fades a base ring, never a ring a search match has', () => {
    const filled = fillDefaultColors(
      { colors: [null, null], rings: [ORANGE, null] },
      () => BLUE,
      () => RED,
      true,
    );
    expect(filled.rings).toEqual([ORANGE, RED]);
    expect(filled.fadingRings).toEqual([false, true]);
  });

  it('still fades them when a filled picture is filled again', () => {
    const refill = (picture: Parameters<typeof fillDefaultColors>[0]) =>
      fillDefaultColors(
        picture,
        () => BLUE,
        () => RED,
        true,
      );
    expect(refill(refill({ colors: [null] })).fadingRings).toEqual([true]);
  });
});

describe('takePassageLook', () => {
  const IVORY: Color = [1, 1, 0.9];

  it('draws a square as its passage, ring included, and leaves the others', () => {
    const picture = takePassageLook(
      { colors: [RED, BLUE, RED], rings: [null, IVORY, null] },
      (i) => (i === 1 ? 0 : null),
    );
    expect(picture.colors).toEqual([RED, RED, RED]);
    expect(picture.rings).toEqual([null, RED, null]);
  });

  it("keeps the passage's own ring, as a search match has", () => {
    const picture = takePassageLook({ colors: [RED, BLUE], rings: [ORANGE, IVORY] }, (i) =>
      i === 1 ? 0 : null,
    );
    expect(picture.rings).toEqual([ORANGE, ORANGE]);
  });

  it('drops the fading of a ring it replaces', () => {
    const filled = fillDefaultColors(
      { colors: [RED, null] },
      () => BLUE,
      (i) => (i === 1 ? IVORY : null),
      true,
    );
    expect(filled.fadingRings).toEqual([false, true]);
    expect(takePassageLook(filled, (i) => (i === 1 ? 0 : null)).fadingRings).toEqual([
      false,
      false,
    ]);
  });

  it('is the same picture when it is taken again', () => {
    const once = takePassageLook({ colors: [RED, BLUE], rings: [null, IVORY] }, (i) =>
      i === 1 ? 0 : null,
    );
    expect(takePassageLook(once, (i) => (i === 1 ? 0 : null))).toEqual(once);
  });
});
