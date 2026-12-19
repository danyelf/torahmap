import { describe, it, expect } from 'vitest';
import type { TanakhOverlay } from '@torahmap/tanakh/overlays/index.ts';
import type { TanakhIdentity } from '@torahmap/tanakh/types.ts';
import {
  downloadStages,
  filesFirst,
  staleAfterLanding,
  waitingOn,
  type Downloads,
  type LandingView,
} from '../packages/shell/src/downloads.ts';
import type { Loaded } from '../packages/kit/src/data/files.ts';
import { referencesOverlay } from '@torahmap/tanakh/overlays/references.ts';
import { tropOverlay } from '@torahmap/tanakh/overlays/trop.ts';
import { echoesOverlay } from '@torahmap/tanakh/overlays/echoes.ts';
import { HAFTARAH_FILES } from '@torahmap/tanakh/overlays/haftarah/readings.ts';
import { searchTool } from '@torahmap/tanakh/search/index.ts';
import { DICTIONARY_FILES, SEARCH_FILES } from '@torahmap/tanakh/search/data.ts';
import { STRUCTURE_FILE, TEXTS_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { SAMPLE_LOADED, SAMPLE_STRUCTURE } from '../apps/tanakh/test/helpers/fixtures.ts';

const COUNTS = referencesOverlay.data.counts;
const HAFTARAH = HAFTARAH_FILES.mappings;
const LEXICON = DICTIONARY_FILES.lexicon;
const PARSE = SEARCH_FILES.parse.optional;
const ALIGNMENT = SEARCH_FILES.alignment.optional;

const without = (...paths: string[]): Loaded =>
  new Map([...SAMPLE_LOADED].filter(([path]) => !paths.includes(path)));
const explore = (
  map: TanakhOverlay[],
  panel: TanakhOverlay | null,
  popup: readonly string[],
): LandingView<TanakhIdentity> => ({
  source: 'overlay',
  map,
  panel,
  search: searchTool,
  popup,
});
const NOTHING = {
  map: null,
  overlayPanel: false,
  overlayFocus: false,
  searchPanel: false,
  popup: false,
};

describe('filesFirst', () => {
  it('names the files of the tools the opening view shows', () => {
    expect(filesFirst({ tools: [referencesOverlay], popup: [] })).toEqual([COUNTS]);
  });

  it('names the files search requires, and not the per-word parse', () => {
    const files = filesFirst({ tools: [searchTool], popup: [] });
    expect(files).toEqual(expect.arrayContaining([TEXTS_FILE, LEXICON]));
    expect(files).not.toContain(PARSE);
  });

  it('names the texts for a pinned verse', () => {
    expect(filesFirst({ tools: [], popup: [TEXTS_FILE] })).toEqual([TEXTS_FILE]);
  });

  it('names every file a pinned square’s popup needs', () => {
    const popup = ['talmud/texts/Berakhot.json', 'talmud/english/Berakhot.json'];
    expect(filesFirst({ tools: [], popup })).toEqual(popup);
  });

  it('names the files the opening search asks for at once, though optional', () => {
    expect(filesFirst({ tools: [searchTool], popup: [], searchFiles: [PARSE] })).toContain(PARSE);
  });

  it('names nothing for a view with no tool and no verse', () => {
    expect(filesFirst({ tools: [], popup: [] })).toEqual([]);
  });
});

describe('downloadStages', () => {
  const structureOnly: Loaded = new Map([[STRUCTURE_FILE, SAMPLE_STRUCTURE]]);

  it('downloads the opening view first, then every other required file, then the optional ones', () => {
    const stages = downloadStages([COUNTS], [searchTool, referencesOverlay], structureOnly);
    expect(stages[0]).toEqual([COUNTS]);
    expect(stages[1]).toEqual(expect.arrayContaining([TEXTS_FILE, LEXICON]));
    expect(stages[1]).not.toContain(COUNTS);
    expect(stages[1]).not.toContain(STRUCTURE_FILE);
    expect(stages[2]).toEqual([PARSE, ALIGNMENT]);
    expect(stages).toHaveLength(3);
  });

  it('goes straight to the other files when the opening view needs none', () => {
    expect(downloadStages([], [referencesOverlay], structureOnly)).toEqual([[COUNTS]]);
  });

  it('downloads a file several tools name once, in the first stage that names it', () => {
    const stages = downloadStages([TEXTS_FILE], [searchTool, tropOverlay], structureOnly);
    expect(stages[0]).toEqual([TEXTS_FILE]);
    expect(stages.flat().filter((path) => path === TEXTS_FILE)).toHaveLength(1);
  });
});

describe('waitingOn', () => {
  const downloads = (d: Partial<Downloads>): Downloads => ({
    pending: new Set(),
    failed: new Set(),
    closed: new Set(),
    ...d,
  });

  it('says loading while a file is on its way', () => {
    expect(waitingOn(['a', 'b'], downloads({ pending: new Set(['b']) }))).toBe('loading');
  });

  it('says failed once a file has failed, even with another still on its way', () => {
    expect(
      waitingOn(['a', 'b'], downloads({ pending: new Set(['b']), failed: new Set(['a']) })),
    ).toBe('failed');
  });

  it('says nothing once the reader has closed the warning, whatever is still on its way', () => {
    expect(
      waitingOn(
        ['a', 'b'],
        downloads({ pending: new Set(['b']), failed: new Set(['a']), closed: new Set(['a']) }),
      ),
    ).toBeNull();
  });

  it('still says failed while one failed file has its warning open', () => {
    expect(
      waitingOn(['a', 'b'], downloads({ failed: new Set(['a', 'b']), closed: new Set(['a']) })),
    ).toBe('failed');
  });

  it('says nothing once every file has landed', () => {
    expect(waitingOn(['a'], downloads({}))).toBeNull();
  });
});

describe('staleAfterLanding', () => {
  it('puts nothing out of date when no tool shown reads the file', () => {
    expect(
      staleAfterLanding(
        without(HAFTARAH),
        SAMPLE_LOADED,
        explore([referencesOverlay], referencesOverlay, [TEXTS_FILE]),
      ),
    ).toEqual(NOTHING);
  });

  it('redraws the map and the popup when the texts land with trop on', () => {
    expect(
      staleAfterLanding(
        without(TEXTS_FILE),
        SAMPLE_LOADED,
        explore([tropOverlay], tropOverlay, [TEXTS_FILE]),
      ),
    ).toMatchObject({ map: 'overlay', overlayPanel: true, popup: true });
  });

  it('redraws the search panel and the popup when the per-word parse lands', () => {
    const withParse = new Map(SAMPLE_LOADED).set(PARSE, { realigned: {}, verses: {} });
    expect(staleAfterLanding(SAMPLE_LOADED, withParse, explore([], null, [TEXTS_FILE]))).toEqual({
      ...NOTHING,
      searchPanel: true,
      popup: true,
    });
  });

  it('redraws the map when an optional file of a search on it lands', () => {
    const withParse = new Map(SAMPLE_LOADED).set(PARSE, { realigned: {}, verses: {} });
    expect(staleAfterLanding(SAMPLE_LOADED, withParse, explore([searchTool], null, [])).map).toBe(
      'overlay',
    );
  });

  it('redraws nothing when the per-word parse lands before the rest of search', () => {
    const before = without(LEXICON);
    const after = new Map(before).set(PARSE, { realigned: {}, verses: {} });
    expect(staleAfterLanding(before, after, explore([searchTool], null, [TEXTS_FILE]))).toEqual(
      NOTHING,
    );
  });

  it('fades the blend when the overlay of a stop the story is between lands', () => {
    const view: LandingView<TanakhIdentity> = {
      source: 'blend',
      map: [referencesOverlay],
      panel: null,
      search: searchTool,
      popup: [],
    };
    expect(staleAfterLanding(without(COUNTS), SAMPLE_LOADED, view).map).toBe('blend');
  });

  it('re-aims the ease when the overlay of the stop it eases to lands', () => {
    const view: LandingView<TanakhIdentity> = {
      source: 'ease',
      map: [referencesOverlay],
      panel: null,
      search: searchTool,
      popup: [],
    };
    expect(staleAfterLanding(without(COUNTS), SAMPLE_LOADED, view).map).toBe('ease');
  });

  it('redraws nothing for a file that leaves its tool waiting on another', () => {
    expect(
      staleAfterLanding(
        without(TEXTS_FILE, LEXICON),
        without(LEXICON),
        explore([searchTool], null, []),
      ),
    ).toEqual(NOTHING);
  });

  it("redraws the picked overlay's panel when its file lands, and not a closed popup", () => {
    expect(
      staleAfterLanding(
        without(COUNTS),
        SAMPLE_LOADED,
        explore([referencesOverlay], referencesOverlay, []),
      ),
    ).toEqual({ ...NOTHING, map: 'overlay', overlayPanel: true, overlayFocus: true });
  });

  it('redraws what the picked overlay says about the focused square when its optional file lands', () => {
    expect(
      staleAfterLanding(without(TEXTS_FILE), SAMPLE_LOADED, explore([], echoesOverlay, [])),
    ).toMatchObject({ overlayPanel: false, overlayFocus: true });
  });

  it('redraws the search panel and the open popup when the dictionary lands, with no search on', () => {
    expect(
      staleAfterLanding(without(LEXICON), SAMPLE_LOADED, explore([], null, [TEXTS_FILE])),
    ).toEqual({
      ...NOTHING,
      searchPanel: true,
      popup: true,
    });
  });

  it('puts the popup out of date when the file its square is in lands, and only that file', () => {
    const view = explore([], null, ['talmud/texts/Berakhot.json']);
    const berakhot = new Map(SAMPLE_LOADED).set('talmud/texts/Berakhot.json', {});
    const shabbat = new Map(SAMPLE_LOADED).set('talmud/texts/Shabbat.json', {});
    expect(staleAfterLanding(SAMPLE_LOADED, berakhot, view).popup).toBe(true);
    expect(staleAfterLanding(SAMPLE_LOADED, shabbat, view).popup).toBe(false);
  });

  it('puts the popup out of date when any of its files lands', () => {
    const english = 'talmud/english/Berakhot.json';
    const view = explore([], null, ['talmud/texts/Berakhot.json', english]);
    const landed = new Map(SAMPLE_LOADED).set(english, []);
    expect(staleAfterLanding(SAMPLE_LOADED, landed, view).popup).toBe(true);
  });
});
