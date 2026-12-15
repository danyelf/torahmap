import { type Color } from '@torahmap/utils';
import { colorsOf } from '../apps/tanakh/test/helpers/termMarks.ts';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  pictureForStop,
  computeBlendedColors,
  stopTools,
  createStoryTools,
  type StoryTools,
} from '../packages/shell/src/scrollytelling/overlayBlender.ts';
import { searchTool } from '@torahmap/tanakh/search/index.ts';
import { getOverlay, registerOverlay } from '@torahmap/tanakh/overlays/registry.ts';
import { referencesOverlay } from '@torahmap/tanakh/overlays/references.ts';
import { settingsFromLink } from '../packages/shell/src/overlays/settings.ts';
import type { ResolvedStoryStop } from '../packages/kit/src/contracts/story.ts';
import type { TanakhLayout } from '@torahmap/tanakh/types.ts';
import type {
  PictureArgs,
  Overlay,
  UrlParamValues,
} from '../packages/kit/src/contracts/overlay.ts';
import type { TanakhOverlay } from '@torahmap/tanakh/overlays/index.ts';
import {
  SAMPLE_COMMENTARY_COUNTS,
  SAMPLE_LOADED,
  testOverlay,
} from '../apps/tanakh/test/helpers/fixtures.ts';
import { getDefaultColor } from '../apps/tanakh/src/baseColor.ts';
import { DIMMED_GRAY } from '../packages/kit/src/contracts/overlay.ts';
import { SEARCH_NON_MATCH_DIM } from '../packages/shell/src/constants.ts';

// The tools a stop can name, as a text hands them over: the overlays these
// tests register, and search. Fresh for each test, which registers its own.
let textTools: StoryTools<TanakhLayout>;

// The blender memoizes per verses array, so a fresh one keeps each test's
// colors its own.
let verses: TanakhLayout[];
beforeEach(() => {
  textTools = createStoryTools({ search: searchTool, overlay: getOverlay });
  verses = [
    { id: 'Genesis.1.1', book: 'Genesis', chapter: 1, verse: 1, x: 0, y: 0, size: 4 },
    { id: 'Genesis.1.2', book: 'Genesis', chapter: 1, verse: 2, x: 0, y: 0, size: 4 },
  ];
});

// Stub overlay that returns several colors for the first verse
const multiColorOverlay: TanakhOverlay = {
  id: 'test-multi-color',
  name: 'Test Multi-color',
  pictureFor: ({ items }) => ({
    colors: items.map((verse) => {
      if (verse.verse === 1) {
        // Multi-color: red + blue
        return [
          [1, 0, 0],
          [0, 0, 1],
        ] as [number, number, number][];
      }
      return [0.5, 0.5, 0.5] as [number, number, number];
    }),
  }),
};

describe('computeBlendedColors multi-color preservation', () => {
  beforeEach(() => {
    registerOverlay(multiColorOverlay);
  });

  afterEach(() => {
    // No deregister API; that's fine — registry holds it for the test session.
  });

  it('preserves multi-color Color[] at rest when fromStop === toStop', () => {
    const stop: ResolvedStoryStop = {
      id: 's1',
      title: 'S',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };
    const result = computeBlendedColors(
      stop,
      stop,
      0,
      verses,
      null,
      new Map(),
      getDefaultColor,
      textTools,
    ).from.colors;

    // Verse 0 should be a Color[] (array of tuples), not a flattened single tuple
    const c0 = result[0];
    expect(Array.isArray(c0)).toBe(true);
    expect(Array.isArray((c0 as unknown[])[0])).toBe(true); // first elem is itself a tuple => Color[]
    expect(c0).toEqual([
      [1, 0, 0],
      [0, 0, 1],
    ]);

    // Verse 1 is a single color tuple
    const c1 = result[1];
    expect(Array.isArray(c1)).toBe(true);
    expect(typeof (c1 as unknown[])[0]).toBe('number'); // first elem is a number => single Color tuple
    expect(c1).toEqual([0.5, 0.5, 0.5]);
  });

  it('preserves multi-color at t === 0 with different stops', () => {
    const fromStop: ResolvedStoryStop = {
      id: 's1',
      title: 'S1',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };
    const toStop: ResolvedStoryStop = {
      id: 's2',
      title: 'S2',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };
    const result = computeBlendedColors(
      fromStop,
      toStop,
      0,
      verses,
      null,
      new Map(),
      getDefaultColor,
      textTools,
    ).from.colors;
    const c0 = result[0];
    expect(Array.isArray(c0)).toBe(true);
    expect(Array.isArray((c0 as unknown[])[0])).toBe(true);
    expect(c0).toEqual([
      [1, 0, 0],
      [0, 0, 1],
    ]);
  });

  it('hands both stops their own colors to fade between mid-transition (0 < t < 1)', () => {
    const fromStop: ResolvedStoryStop = {
      id: 's1',
      title: 'S1',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };
    const toStop: ResolvedStoryStop = {
      id: 's2',
      title: 'S2',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };
    const layer = computeBlendedColors(
      fromStop,
      toStop,
      0.5,
      verses,
      null,
      new Map(),
      getDefaultColor,
      textTools,
    );
    const stripes = [
      [1, 0, 0],
      [0, 0, 1],
    ];
    expect(layer.from.colors[0]).toEqual(stripes);
    expect(layer.to?.colors[0]).toEqual(stripes);
    expect(layer.t).toBe(0.5);
  });
});

describe('story stop settings reach the overlay', () => {
  let received: Record<string, string | undefined> | null = null;

  const settingsOverlay: TanakhOverlay = {
    id: 'test-settings',
    name: 'Test Settings',
    urlParams: [{ key: 'state', kind: 'token', allowed: ['on', 'off'] }],
    settingsFromUrl: (params) => params,
    settingsToUrl: () => ({}),
    pictureFor({ items, settings }: PictureArgs<TanakhLayout, UrlParamValues>) {
      received = { ...settings };
      return { colors: items.map(() => [0.5, 0.5, 0.5] as [number, number, number]) };
    },
  };

  function stopWith(overlayParams: Record<string, string>): ResolvedStoryStop {
    return {
      id: 's',
      title: 'S',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-settings',
      overlayParams,
    };
  }

  beforeEach(() => {
    registerOverlay(settingsOverlay);
    received = null;
  });

  it('passes a declared setting through', () => {
    const stop = stopWith({ state: 'on' });
    computeBlendedColors(stop, stop, 0, verses, null, new Map(), getDefaultColor, textTools);
    expect(received).toEqual({ state: 'on' });
  });

  it('drops a value the overlay did not allow', () => {
    // Story stops are hand-written, so they are checked like any link.
    const stop = stopWith({ state: 'sideways' });
    computeBlendedColors(stop, stop, 0, verses, null, new Map(), getDefaultColor, textTools);
    expect(received).toEqual({});
  });

  it('drops a key the overlay never declared', () => {
    const stop = stopWith({ state: 'off', nonsense: 'x' });
    computeBlendedColors(stop, stop, 0, verses, null, new Map(), getDefaultColor, textTools);
    expect(received).toEqual({ state: 'off' });
  });

  it("hands an overlay with its own settings type the settings it builds from the stop's", () => {
    let handed: unknown = null;
    const typedOverlay: Overlay<TanakhLayout, { on: boolean }> = {
      id: 'test-typed-settings',
      name: 'Test Typed Settings',
      urlParams: [{ key: 'state', kind: 'token', allowed: ['on', 'off'] }],
      settingsFromUrl: (params) => ({ on: params.state === 'on' }),
      settingsToUrl: () => ({}),
      pictureFor({ items, settings }) {
        handed = settings;
        return { colors: items.map(() => [0.5, 0.5, 0.5] as [number, number, number]) };
      },
    };
    registerOverlay(typedOverlay);

    const stop = { ...stopWith({ state: 'on' }), overlay: 'test-typed-settings' };
    computeBlendedColors(stop, stop, 0, verses, null, new Map(), getDefaultColor, textTools);
    expect(handed).toEqual({ on: true });
  });
});

describe('the blender evaluates without disturbing the overlay', () => {
  beforeEach(() => {
    registerOverlay(referencesOverlay);
  });

  it("a blend leaves Commentary's colors for the held settings unchanged", () => {
    // The overlay holds no settings of its own; the app does, and the blend
    // reads only each stop's own settings, never the app's — so what the app
    // holds cannot be touched, by construction. What this guards is the
    // shared per-category memo: blending two other categories must not leave
    // it painting the held one differently.
    const held = settingsFromLink(referencesOverlay, { category: 'Midrash' });
    const verse = verses[0];
    const before = referencesOverlay.pictureFor({
      items: [verse],
      settings: held,
      data: {
        counts: SAMPLE_COMMENTARY_COUNTS,
      },
      focus: { hovered: null, pinned: null },
    }).colors[0];

    const fromStop: ResolvedStoryStop = {
      id: 'a',
      title: 'A',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'references',
      overlayParams: { category: 'Talmud' },
    };
    const toStop: ResolvedStoryStop = {
      id: 'b',
      title: 'B',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'references',
      overlayParams: { category: 'Mishnah' },
    };
    computeBlendedColors(
      fromStop,
      toStop,
      0.5,
      verses,
      null,
      SAMPLE_LOADED,
      getDefaultColor,
      textTools,
    );

    expect(
      referencesOverlay.pictureFor({
        items: [verse],
        settings: held,
        data: {
          counts: SAMPLE_COMMENTARY_COUNTS,
        },
        focus: { hovered: null, pinned: null },
      }).colors[0],
    ).toEqual(before);
  });
});

describe('the blender memoizes colors by settings', () => {
  it('calls pictureFor once per distinct settings across repeated blends, not once per call', () => {
    const pictureForSpy = vi.fn(({ items }: { items: TanakhLayout[] }) => ({
      colors: items.map(() => [0.2, 0.2, 0.2] as [number, number, number]),
    }));
    const memoOverlay: TanakhOverlay = {
      id: 'test-memo',
      name: 'Test Memo',
      urlParams: [{ key: 'state', kind: 'token' }],
      settingsFromUrl: (params) => params,
      settingsToUrl: () => ({}),
      pictureFor: pictureForSpy,
    };
    registerOverlay(memoOverlay);

    const fromStop: ResolvedStoryStop = {
      id: 'm1',
      title: 'M1',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-memo',
      overlayParams: { state: 'a' },
    };
    const toStop: ResolvedStoryStop = {
      id: 'm2',
      title: 'M2',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-memo',
      overlayParams: { state: 'b' },
    };

    const loaded = new Map();
    computeBlendedColors(fromStop, toStop, 0.5, verses, null, loaded, getDefaultColor, textTools);
    computeBlendedColors(fromStop, toStop, 0.5, verses, null, loaded, getDefaultColor, textTools);

    // Two distinct settings (state 'a' and 'b') across two blends: once each,
    // not once per call — the second blend shares both cache entries.
    expect(pictureForSpy).toHaveBeenCalledTimes(2);
  });
});

describe('the blender only skips the memo for a hover-responsive overlay', () => {
  it('recomputes a hover-responsive overlay every call, but memoizes one that never reads hover', () => {
    const hoverPictureFor = vi.fn(({ items }: { items: TanakhLayout[] }) => ({
      colors: items.map(() => [0.3, 0.3, 0.3] as [number, number, number]),
    }));
    const hoverOverlay: TanakhOverlay = {
      id: 'test-hover',
      name: 'Test Hover',
      pictureFor: hoverPictureFor,
      hoverChangesPicture: () => false,
    };
    registerOverlay(hoverOverlay);

    const noHoverPictureFor = vi.fn(({ items }: { items: TanakhLayout[] }) => ({
      colors: items.map(() => [0.4, 0.4, 0.4] as [number, number, number]),
    }));
    const noHoverOverlay: TanakhOverlay = {
      id: 'test-no-hover',
      name: 'Test No Hover',
      pictureFor: noHoverPictureFor,
    };
    registerOverlay(noHoverOverlay);

    const hoverStop: ResolvedStoryStop = {
      id: 'h',
      title: 'H',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-hover',
    };
    const noHoverStop: ResolvedStoryStop = {
      id: 'n',
      title: 'N',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-no-hover',
    };

    const [verseA, verseB] = verses;

    const loaded = new Map();
    computeBlendedColors(
      hoverStop,
      hoverStop,
      0,
      verses,
      verseA,
      loaded,
      getDefaultColor,
      textTools,
    );
    computeBlendedColors(
      hoverStop,
      hoverStop,
      0,
      verses,
      verseB,
      loaded,
      getDefaultColor,
      textTools,
    );
    computeBlendedColors(
      noHoverStop,
      noHoverStop,
      0,
      verses,
      verseA,
      loaded,
      getDefaultColor,
      textTools,
    );
    computeBlendedColors(
      noHoverStop,
      noHoverStop,
      0,
      verses,
      verseB,
      loaded,
      getDefaultColor,
      textTools,
    );

    // Declares hoverChangesPicture: its colors could depend on which verse is
    // hovered, so every call with a hovered verse is evaluated fresh.
    expect(hoverPictureFor).toHaveBeenCalledTimes(2);
    // Doesn't declare hoverChangesPicture: hover isn't part of its cache key, so
    // the second call (same settings) hits the entry the first call made.
    expect(noHoverPictureFor).toHaveBeenCalledTimes(1);
  });
});

describe('pictureForStop', () => {
  it('gives a stop the same colors whether asked directly or as a zero blend', () => {
    registerOverlay(multiColorOverlay);
    const stop: ResolvedStoryStop = {
      id: 's1',
      text: '',
      camera: { x: 0, y: 0, zoom: 1 },
      overlay: 'test-multi-color',
    };

    expect(pictureForStop(stop, verses, null, new Map(), getDefaultColor, textTools)).toEqual(
      computeBlendedColors(stop, stop, 0, verses, null, new Map(), getDefaultColor, textTools).from,
    );
  });
});

describe('a stop whose overlay data is missing', () => {
  const RED: Color = [1, 0, 0];
  const late = testOverlay({
    id: 'test-late-data',
    name: 'Late',
    data: { marks: 'late.json' },
    pictureFor: ({ items }) => ({ colors: items.map(() => RED) }),
  });
  const stop: ResolvedStoryStop = {
    id: 'late',
    title: 'L',
    text: '',
    camera: { x: 0, y: 0, zoom: 1 },
    overlay: 'test-late-data',
  };
  const bare: ResolvedStoryStop = { ...stop, id: 'bare', overlay: null };

  beforeEach(() => registerOverlay(late));

  it('is drawn without the overlay, and with it once the data arrives', () => {
    expect(pictureForStop(stop, verses, null, new Map(), getDefaultColor, textTools)).toEqual(
      pictureForStop(bare, verses, null, new Map(), getDefaultColor, textTools),
    );
    const arrived = pictureForStop(
      stop,
      verses,
      null,
      new Map([['late.json', {}]]),
      getDefaultColor,
      textTools,
    );
    expect(arrived.colors).toEqual([RED, RED]);
  });

  it('serves the same picture for the same loaded value, and a fresh one for a new value', () => {
    const loaded = new Map([['late.json', {}]]);
    const first = pictureForStop(stop, verses, null, loaded, getDefaultColor, textTools);
    expect(pictureForStop(stop, verses, null, loaded, getDefaultColor, textTools)).toBe(first);
    expect(
      pictureForStop(stop, verses, null, new Map([['late.json', {}]]), getDefaultColor, textTools),
    ).not.toBe(first);
  });
});

describe('a stop that searches', () => {
  const gray = DIMMED_GRAY[0];
  const DIM = SEARCH_NON_MATCH_DIM;

  beforeEach(() => {
    registerOverlay(multiColorOverlay);
  });

  function stopWith(extra: Partial<ResolvedStoryStop>): ResolvedStoryStop {
    return { id: 'search', text: '', camera: { x: 0, y: 0, zoom: 1 }, overlay: null, ...extra };
  }

  it('fills its matches and dims the rest, as search alone always has', () => {
    // "God" is in Genesis 1:1 and not 1:2.
    const picture = pictureForStop(
      stopWith({ searchParams: { search: 'God' } }),
      verses,
      null,
      SAMPLE_LOADED,
      getDefaultColor,
      textTools,
    );

    expect(picture.colors[0]).toEqual(colorsOf('God')[0]);
    expect(picture.colors[1]).toEqual([gray, gray, gray]);
    expect(picture.rings).toBeUndefined();
  });

  it('rings its matches over its overlay and dims the rest', () => {
    const stop = stopWith({ overlay: 'test-multi-color', searchParams: { search: 'God' } });
    const picture = pictureForStop(stop, verses, null, SAMPLE_LOADED, getDefaultColor, textTools);

    expect(picture.colors[0]).toEqual([
      [1, 0, 0],
      [0, 0, 1],
    ]);
    expect(picture.rings![0]).toEqual(colorsOf('God')[0]);
    expect(picture.colors[1]).toEqual([0.5 * DIM, 0.5 * DIM, 0.5 * DIM]);
    expect(picture.rings![1]).toBeNull();
  });

  it('keeps apart stops that differ only in their search', () => {
    const god = stopWith({ overlay: 'test-multi-color', searchParams: { search: 'God' } });
    const earth = { ...god, id: 'earth', searchParams: { search: 'earth' } };
    expect(
      pictureForStop(god, verses, null, SAMPLE_LOADED, getDefaultColor, textTools),
    ).not.toEqual(pictureForStop(earth, verses, null, SAMPLE_LOADED, getDefaultColor, textTools));
  });

  it('is drawn without the search before search has its files, and with it once they arrive', () => {
    const stop = stopWith({ searchParams: { search: 'God' } });
    expect(pictureForStop(stop, verses, null, new Map(), getDefaultColor, textTools)).toEqual(
      pictureForStop(stopWith({ id: 'bare' }), verses, null, new Map(), getDefaultColor, textTools),
    );
    expect(
      pictureForStop(stop, verses, null, SAMPLE_LOADED, getDefaultColor, textTools).colors[0],
    ).toEqual(colorsOf('God')[0]);
  });
});

describe('stopTools', () => {
  const stop = (fields: Partial<ResolvedStoryStop>): ResolvedStoryStop => ({
    id: 's',
    title: 'S',
    text: '',
    camera: { x: 0, y: 0, zoom: 1 },
    overlay: null,
    ...fields,
  });

  it("names the stop's overlay, and search when the stop searches", () => {
    registerOverlay(referencesOverlay);
    expect(
      stopTools(stop({ overlay: 'references', searchParams: { search: 'אור' } }), textTools),
    ).toEqual([referencesOverlay, searchTool]);
  });

  it('names nothing for a stop with no overlay and no word to search', () => {
    expect(stopTools(stop({ searchParams: { search: 'א' } }), textTools)).toEqual([]);
  });

  it("finds the stop's overlay among the text's own", () => {
    const own = { ...multiColorOverlay, id: 'own' };
    const tools = createStoryTools<TanakhLayout>({
      search: searchTool,
      overlay: (id) => (id === 'own' ? own : undefined),
    });
    expect(stopTools(stop({ overlay: 'own' }), tools)).toEqual([own]);
    expect(stopTools(stop({ overlay: 'references' }), tools)).toEqual([]);
  });
});
