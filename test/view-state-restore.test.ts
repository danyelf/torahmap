import { indexItems, worldToScreen } from '@torahmap/engine';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { parseUrlState } from '../packages/shell/src/urlState.ts';
import {
  resolveViewState,
  cameraForView,
  opensFolded,
  applyViewState,
  type ViewState,
} from '../packages/shell/src/viewState.ts';
import { registerAllOverlays, getOverlay } from '@torahmap/tanakh/overlays/index.ts';
import { configure as configureSearch } from '@torahmap/tanakh/search/index.ts';
import { SAMPLE_VERSES, SAMPLE_LOADED } from '../apps/tanakh/test/helpers/fixtures.ts';
import { dataFor } from '../packages/kit/src/data/files.ts';
import {
  mockHistory,
  mockWindowLocation,
  restoreAllMocks,
} from '../apps/tanakh/test/helpers/mocks.ts';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { readLink, writeLink } from '@torahmap/link';
import { settingsFromLink, settingsToLink } from '../packages/shell/src/overlays/settings.ts';
import { searchTool } from '@torahmap/tanakh/search/index.ts';

const START_CAMERA = { x: -500, y: 40, zoom: 0.2 };
// A link names no zoom when it is this one.
const LINK_ZOOM = LINK_KEYS.zoom.start;

// The settings held for the overlay a view last drew.
let settings: unknown;

function viewFor(link: string): ViewState {
  mockWindowLocation(`http://localhost:5173/${link}`);
  return resolveViewState(
    parseUrlState(LINK_KEYS),
    START_CAMERA,
    LINK_ZOOM,
    (id) => getOverlay(id) !== undefined,
  );
}

/** Where a view's settings leave an overlay's controls, drawn the way main.ts draws them. */
function controlsAfter(link: string): HTMLElement {
  const view = viewFor(link);
  const overlay = getOverlay(view.overlay);
  const container = document.createElement('div');
  if (overlay) {
    settings = settingsFromLink(overlay, view.overlayParams);
    overlay.renderControls?.(
      container,
      settings,
      (update) => (settings = update(settings)),
      dataFor(overlay, SAMPLE_LOADED),
      () => {},
    );
  }
  return container;
}

describe('restoring a link as one complete view', () => {
  beforeEach(() => {
    mockHistory('http://localhost:5173/');
    registerAllOverlays();
    settings = undefined;
    configureSearch({ verses: SAMPLE_VERSES, callbacks: { onVerseClick: vi.fn() } });
  });

  afterEach(() => {
    restoreAllMocks();
  });

  describe('which mode a link opens in', () => {
    it('opens an old search link with no search and no overlay', () => {
      const view = viewFor('?overlay=search&q=light');
      expect(view.mode).toBe('explore');
      expect(view.overlay).toBe('none');
      expect(view.searchParams).toEqual({});
    });

    it('opens a link that only searches in Explore, with its search', () => {
      const view = viewFor('?search=light');
      expect(view.mode).toBe('explore');
      expect(view.overlay).toBe('none');
      expect(view.searchParams).toEqual({ search: 'light' });
    });

    it('keeps the search whatever overlay the link names', () => {
      expect(viewFor('?search=light&overlay=trop').searchParams).toEqual({ search: 'light' });
    });

    it('opens a camera-only link in Explore', () => {
      const view = viewFor('?zoom=3&x=0&y=0');

      expect(view.mode).toBe('explore');
      expect(view.camera).toEqual({ x: 0, y: 0, zoom: 3 });
    });

    it('opens an empty link as the story, with Explore reset', () => {
      expect(viewFor('')).toEqual({
        mode: 'story',
        story: null,
        stop: null,
        overlay: 'none',
        overlayParams: {},
        searchParams: {},
        square: null,
        camera: START_CAMERA,
        inPlace: false,
      });
    });

    it('opens a link naming a story and stop as that story at that stop', () => {
      const view = viewFor('?story=tour&stop=intro');

      expect(view.mode).toBe('story');
      expect(view.story).toBe('tour');
      expect(view.stop).toBe('intro');
    });

    it('opens an old single-story link as a story, naming no stop', () => {
      const view = viewFor('?story=abraham_call');

      expect(view.mode).toBe('story');
      expect(view.story).toBe('abraham_call');
      expect(view.stop).toBeNull();
    });

    it('opens a stop without a story as the story, at that stop', () => {
      const view = viewFor('?stop=abraham_zoom');

      expect(view.mode).toBe('story');
      expect(view.story).toBeNull();
      expect(view.stop).toBe('abraham_zoom');
    });

    it('opens a stop link by its stop alone, as writeLink writes it', () => {
      expect(viewFor('?stop=abraham_zoom&verse=Genesis.1.1&overlay=trop&zoom=3')).toEqual(
        viewFor('?stop=abraham_zoom'),
      );
    });
  });

  describe('fields the link leaves out', () => {
    it('holds no overlay and no verse when the link names neither', () => {
      const view = viewFor('?zoom=2');

      expect(view.overlay).toBe('none');
      expect(view.square).toBeNull();
    });

    it('carries the linked verse as the id it names', () => {
      expect(viewFor('?verse=I.Samuel.1.5').square).toBe('I.Samuel.1.5');
    });

    it('pins a verse through a written link and back', () => {
      const square = SAMPLE_VERSES[3];
      const view = viewFor(writeLink({ square: square.id, overlayParams: {} }, LINK_KEYS));
      expect(indexItems(SAMPLE_VERSES).find(view.square ?? '')).toBe(square);
    });

    it('pins nothing for a verse the map does not hold, and keeps the camera', () => {
      for (const ref of ['Genesis.01.1', 'genesis.1.1', 'Genesis.1.999']) {
        const view = viewFor(`?verse=${ref}&zoom=3`);
        expect(indexItems(SAMPLE_VERSES).find(view.square ?? '')).toBeNull();
        expect(view.camera.zoom).toBe(3);
      }
    });

    it('holds the start position when the link gives only a zoom', () => {
      expect(viewFor('?zoom=2').camera).toEqual({ ...START_CAMERA, zoom: 2 });
    });

    it('opens on the start camera when the link names neither a zoom nor a verse', () => {
      expect(viewFor('?overlay=trop').camera).toEqual(START_CAMERA);
      expect(viewFor('?search=light').camera).toEqual(START_CAMERA);
    });

    it('zooms in to a verse the link names without a zoom', () => {
      expect(viewFor('?verse=I.Samuel.1.5').camera.zoom).toBe(LINK_ZOOM);
    });

    it('reopens a written view at the zoom a link leaves out', () => {
      const camera = { x: 12, y: 34, zoom: LINK_ZOOM };
      expect(viewFor(writeLink({ ...camera, overlayParams: {} }, LINK_KEYS)).camera).toEqual(
        camera,
      );
    });

    it('holds no overlay for an overlay id nobody registered', () => {
      expect(viewFor('?overlay=nonexistent').overlay).toBe('none');
    });
  });

  it('centers the verse at the zoom the link asked for', () => {
    const view = viewFor('?verse=Genesis.1.1&zoom=8');
    const verse = SAMPLE_VERSES[0];
    const viewport = { width: 1000, height: 800 };
    const camera = cameraForView(view.camera, verse, { x: 500, y: 300 }, viewport);

    const middle = { x: verse.x + verse.size / 2, y: verse.y + verse.size / 2 };
    const screen = worldToScreen(middle, camera, viewport);
    expect(camera.zoom).toBe(8);
    expect(screen.x).toBeCloseTo(500);
    expect(screen.y).toBeCloseTo(300);
  });

  describe('controls drawn after the settings arrive', () => {
    it('shows Midrash in the commentary category dropdown', () => {
      const controls = controlsAfter('?overlay=references&category=Midrash');

      expect(controls.querySelector<HTMLSelectElement>('#category-select')?.value).toBe('Midrash');
    });

    it('returns the commentary dropdown to all links when the link names no category', () => {
      controlsAfter('?overlay=references&category=Midrash');
      const controls = controlsAfter('?overlay=references');

      expect(controls.querySelector<HTMLSelectElement>('#category-select')?.value).toBe('total');
    });

    it('shows Sephardi in the haftarah custom dropdown', () => {
      const controls = controlsAfter('?overlay=haftarah&custom=sephardi');

      expect(controls.querySelector<HTMLSelectElement>('#custom-select')?.value).toBe('sephardi');
    });

    it('marks the trop button the link names', () => {
      const controls = controlsAfter('?overlay=trop&trop=tipcha');

      expect(controls.querySelector<HTMLElement>('.trop-grid button.selected')?.dataset.slug).toBe(
        'tipcha',
      );
    });

    it('shows the trop tab the link names', () => {
      const controls = controlsAfter('?overlay=trop&trop=tarcha&tab=poetic');

      expect(controls.querySelector<HTMLElement>('.trop-tabs .selected')?.dataset.tab).toBe(
        'poetic',
      );
      expect(controls.querySelector<HTMLElement>('.trop-grid button.selected')?.dataset.slug).toBe(
        'tarcha',
      );
    });

    it('clears the trop selection when the link names no mark', () => {
      controlsAfter('?overlay=trop&trop=tipcha');
      const controls = controlsAfter('?overlay=trop');

      expect(settingsToLink(getOverlay('trop')!, settings)).toEqual({});
      expect(controls.querySelector('.trop-grid button.selected')).toBeNull();
    });

    it('clears the search when the link names none', () => {
      settings = settingsFromLink(searchTool!, viewFor('?search=light').searchParams);
      expect(settingsToLink(searchTool!, settings).search).toBe('light');

      settings = settingsFromLink(searchTool!, viewFor('?overlay=trop').searchParams);
      expect(settingsToLink(searchTool!, settings)).toEqual({});
    });
  });
});

describe('a returning reader', () => {
  it('opens folded for a view or for no link', () => {
    expect(opensFolded(readLink('?verse=Genesis.1.1', LINK_KEYS), true)).toBe(true);
    expect(opensFolded(readLink('', LINK_KEYS), true)).toBe(true);
  });

  it('opens unfolded for a stop link, with or without its story', () => {
    expect(opensFolded(readLink('?story=tour&stop=abraham_zoom', LINK_KEYS), true)).toBe(false);
    expect(opensFolded(readLink('?stop=abraham_zoom', LINK_KEYS), true)).toBe(false);
  });

  it('opens folded on a first visit to a map that opens without its story, except at a stop', () => {
    expect(opensFolded(readLink('', LINK_KEYS), false, false)).toBe(true);
    expect(opensFolded(readLink('?stop=abraham_zoom', LINK_KEYS), false, false)).toBe(false);
  });

  it('opens unfolded when the story was never folded', () => {
    expect(opensFolded(readLink('?verse=Genesis.1.1', LINK_KEYS), false)).toBe(false);
  });
});

describe('the order in which a view is restored', () => {
  beforeEach(() => {
    mockHistory('http://localhost:5173/');
    registerAllOverlays();
  });

  afterEach(() => {
    restoreAllMocks();
  });

  function stepsFor(link: string): unknown[][] {
    const calls: unknown[][] = [];
    const record =
      (name: string) =>
      (...args: unknown[]) => {
        calls.push([name, ...args]);
      };
    applyViewState(viewFor(link), {
      foldStory: record('foldStory'),
      find: (id) => (calls.push(['find', id]), id),
      pin: record('pin'),
      moveCamera: (camera, item) => calls.push(['moveCamera', camera.zoom, item]),
      setTools: () => calls.push(['setTools']),
      showPin: record('showPin'),
      openStory: record('openStory'),
    });
    return calls;
  }

  it('folds the story before pinning the verse, moving the camera onto it and setting the tools', () => {
    expect(stepsFor('?verse=Genesis.1.1&zoom=8&overlay=trop')).toEqual([
      ['foldStory', 'overlay', false, false],
      ['find', 'Genesis.1.1'],
      ['pin', 'Genesis.1.1'],
      ['moveCamera', 8, 'Genesis.1.1'],
      ['setTools'],
    ]);
  });

  it('opens the map alone, and does not center the verse, for a link with a verse and a position', () => {
    const steps = stepsFor('?verse=Genesis.1.1&zoom=8&x=1&y=2&overlay=trop');
    expect(steps).toContainEqual(['foldStory', 'overlay', false, true]);
    expect(steps).toContainEqual(['pin', 'Genesis.1.1']);
    expect(steps).toContainEqual(['moveCamera', 8, null]);
  });

  it('opens the search panel for a link with a search', () => {
    expect(stepsFor('?search=light&verse=Genesis.1.1')[0]).toEqual([
      'foldStory',
      'search',
      false,
      false,
    ]);
  });

  it('opens an empty overlay panel for a link with neither a search nor an overlay', () => {
    expect(stepsFor('?verse=Genesis.1.1')[0]).toEqual(['foldStory', 'overlay', true, false]);
  });

  it('clears the pin for a link with no verse, and shows the empty popup after the tools are set', () => {
    expect(stepsFor('?overlay=trop&zoom=2')).toEqual([
      ['foldStory', 'overlay', false, false],
      ['pin', null],
      ['moveCamera', 2, null],
      ['setTools'],
      ['showPin'],
    ]);
  });

  it('opens a stop link’s story last', () => {
    const calls = stepsFor('?story=creation&stop=light');
    expect(calls.map(([name]) => name)).toEqual([
      'pin',
      'moveCamera',
      'setTools',
      'showPin',
      'openStory',
    ]);
    expect(calls.at(-1)).toEqual(['openStory', 'creation', 'light']);
  });
});
