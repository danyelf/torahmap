import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTextIndex, createTermSearch, english, type TermSettings } from '../src/index.ts';
import { TERM_SEARCH_PARAMS } from '@torahmap/link';

interface Data {
  readonly lines: Record<string, string>;
}

const data: Data = { lines: { a: 'alpha beta', b: 'gamma delta', c: 'gammas' } };
const items = Object.keys(data.lines).map((id) => ({ id, x: 0, y: 0, size: 1 }));

const index = buildTextIndex(
  Object.entries(data.lines).map(([id, en]) => ({ id, ref: `Line ${id}`, text: { en } })),
  [english],
);

const search = createTermSearch<{ id: string }, Data>({
  languages: [english],
  data: { lines: 'lines.json' },
  index: () => index,
  noun: { one: 'line', many: 'lines' },
  placeholder: 'Search…',
  description: 'Any word.',
  urlParams: TERM_SEARCH_PARAMS,
});

const fromLink = (params: Record<string, string>): TermSettings =>
  search.tool.settingsFromUrl!(params);

describe('a term search with no extra mode', () => {
  it('reads and writes its terms and their modes in the link', () => {
    const settings = fromLink({ search: 'gamma', mode: 'w' });
    expect(search.tool.settingsToUrl!(settings)).toEqual({ search: 'gamma', mode: 'w' });
  });

  it('colors the items a whole word finds, and only those', () => {
    const settings = fromLink({ search: 'gamma', mode: 'w' });
    const colors = search.tool.pictureFor({
      items,
      settings,
      data,
      focus: { hovered: null, pinned: null },
    }).colors;
    expect(colors.map((c) => c !== null)).toEqual([false, true, false]);
  });

  it('finds a substring inside longer words by default', () => {
    const settings = fromLink({ search: 'gamma' });
    const colors = search.tool.pictureFor({
      items,
      settings,
      data,
      focus: { hovered: null, pinned: null },
    }).colors;
    expect(colors.map((c) => c !== null)).toEqual([false, true, true]);
  });

  it('counts its results by its own noun', () => {
    const container = document.createElement('div');
    search.tool.renderControls!(
      container,
      fromLink({ search: 'gamma' }),
      () => {},
      data,
      () => {},
    );
    expect(container.querySelector('#search-hit-caption')!.textContent!.match(/\d+/g)).toEqual([
      '2',
    ]);
    search.tool.destroy!();
  });

  it('hands a clicked result back as its item', () => {
    let picked: string | null = null;
    search.configure(items, (item) => (picked = item.id));
    const container = document.createElement('div');
    search.tool.renderControls!(
      container,
      fromLink({ search: 'delta' }),
      () => {},
      data,
      () => {},
    );
    container.querySelector<HTMLElement>('.search-result')!.click();
    expect(picked).toBe('b');
    search.tool.destroy!();
  });
});

describe('a term search counting wholes', () => {
  const wholes = createTermSearch<{ id: string }, Data>({
    languages: [english],
    data: { lines: 'lines.json' },
    index: () =>
      buildTextIndex(
        [
          { id: 'x.0', ref: 'x0', text: { en: 'gamma' } },
          { id: 'x.1', ref: 'x1', text: { en: 'gamma' } },
          { id: 'y.0', ref: 'y0', text: { en: 'gamma' } },
        ],
        [english],
      ),
    noun: { one: 'piece', many: 'pieces' },
    countedAs: { noun: { one: 'poem', many: 'poems' }, of: (id) => id.split('.')[0] },
    placeholder: 'Search…',
    description: 'Any word.',
    urlParams: TERM_SEARCH_PARAMS,
  });

  it('says how many wholes match, by their noun', () => {
    const container = document.createElement('div');
    const settings = wholes.tool.settingsFromUrl!({ search: 'gamma' });
    wholes.tool.renderControls!(
      container,
      settings,
      () => {},
      data,
      () => {},
    );
    expect(container.querySelector('#search-hit-caption')!.textContent!.match(/\d+/g)).toEqual([
      '2',
    ]);
    expect(wholes.hitCount(data, settings, settings.terms[0])).toBe(2);
    wholes.tool.destroy!();
  });

  it('lists each whole once, at its first match', () => {
    const container = document.createElement('div');
    const settings = wholes.tool.settingsFromUrl!({ search: 'gamma' });
    wholes.tool.renderControls!(
      container,
      settings,
      () => {},
      data,
      () => {},
    );
    const rows = [...container.querySelectorAll('.search-result')].map((r) => r.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('x0');
    expect(rows[1]).toContain('y0');
    wholes.tool.destroy!();
  });
});

describe('where a term falls in a text', () => {
  it('gives each match with the term that made it, longest first when they overlap', () => {
    const settings = fromLink({ search: 'gamma,gam' });
    const [first, second] = search.tool.textMatches!(items[2], 'a gammas', 'en', settings, data);
    expect(first).toMatchObject({ start: 2, end: 7, termIndex: 0 });
    expect(second).toBeUndefined();
  });
});

describe('the words that translate a match', () => {
  const lines = { a: { en: 'two red houses', fr: 'deux maisons rouges' } };
  const french = { ...english, id: 'fr', claims: () => false };
  const pairs = [
    ['two', 'deux'],
    ['red', 'rouges'],
    ['houses', 'maisons'],
  ];
  const bilingual = createTermSearch<{ id: string }, Data>({
    languages: [french, english],
    data: { lines: 'lines.json' },
    index: () => buildTextIndex([{ id: 'a', ref: 'a', text: lines.a }], [french, english]),
    noun: { one: 'line', many: 'lines' },
    placeholder: 'Search…',
    description: 'Any word.',
    urlParams: TERM_SEARCH_PARAMS,
    translate: (_data, _id, from, ranges) =>
      pairs.flatMap(([en, fr]) => {
        const [source, target] = from === 'en' ? [en, fr] : [fr, en];
        const at = lines.a[from as 'en' | 'fr'].indexOf(source);
        const start = lines.a[from === 'en' ? 'fr' : 'en'].indexOf(target);
        return ranges.some((r) => r.start < at + source.length && at < r.end)
          ? [{ start, end: start + target.length }]
          : [];
      }),
  });
  const marks = (term: string, language: 'en' | 'fr') => {
    const settings = bilingual.tool.settingsFromUrl!({ search: term });
    const shown = bilingual.tool.highlightItemText!(
      items[0],
      lines.a[language],
      language as 'en',
      settings,
      data,
    )!;
    expect(shown.textContent).toBe(lines.a[language]);
    return [...shown.querySelectorAll('mark')];
  };
  const isTranslation = (mark: HTMLElement) => mark.classList.contains('translation');

  it('are marked in the other text as a translation, in the color of the match', () => {
    const [match] = marks('red', 'en');
    const [translation, ...rest] = marks('red', 'fr');
    expect(translation.textContent).toBe('rouges');
    expect(rest).toEqual([]);
    expect(isTranslation(match)).toBe(false);
    expect(isTranslation(translation)).toBe(true);
    const rgb = (css: string) => css.match(/\d+/g)!.slice(0, 3);
    expect(rgb(translation.style.getPropertyValue('--mark-color'))).toEqual(
      rgb(match.style.background),
    );
  });

  it('are one mark where one term claims neighbors, and one each for two terms', () => {
    expect(marks('red houses', 'fr').map((m) => m.textContent)).toEqual(['maisons rouges']);
    expect(marks('red,houses', 'fr').map((m) => m.textContent)).toEqual(['maisons', 'rouges']);
  });

  it('give way to a word another term matches there', () => {
    const [, rouges] = marks('red,houses,rouges', 'fr');
    expect(rouges.textContent).toBe('rouges');
    expect(isTranslation(rouges)).toBe(false);
  });
});

describe("a term search's summary", () => {
  let builds = 0;
  const narrowing = createTermSearch<{ id: string }, Data, string>({
    languages: [english],
    data: { lines: 'lines.json' },
    index: () => index,
    noun: { one: 'line', many: 'lines' },
    placeholder: 'Search…',
    description: 'Any word.',
    urlParams: TERM_SEARCH_PARAMS,
    extra: {
      id: 'narrow',
      letter: 'n',
      label: 'narrowed',
      offered: () => true,
      possible: () => true,
      isDefault: () => true,
      build: () => {
        builds++;
        return 'built';
      },
      shownAs: (x, term) => `${term.text} as ${x}`,
    },
  });
  const settings = narrowing.tool.settingsFromUrl!({ search: 'gamma' });
  const shown = () => narrowing.tool.summary!(settings, data).terms?.map((t) => t.shown);

  it('shows the word as typed, and builds nothing, until the search has built its data', () => {
    expect(shown()).toEqual([undefined]);
    expect(builds).toBe(0);

    narrowing.tool.prebuild!(data);
    expect(shown()).toEqual(['gamma as built']);
    expect(builds).toBe(1);
  });
});

describe('the words a search that finds nothing offers', () => {
  const offering = createTermSearch<{ id: string }, Data>({
    languages: [english],
    data: { lines: 'lines.json' },
    index: () => index,
    noun: { one: 'line', many: 'lines' },
    placeholder: 'Search…',
    description: 'Any word.',
    urlParams: TERM_SEARCH_PARAMS,
    wordsToTry: (_data, typed) => (typed === 'gama' ? ['gamma', 'gammas'] : []),
  });
  let settings: TermSettings;
  function draw(link: Record<string, string>): () => HTMLButtonElement[] {
    settings = offering.tool.settingsFromUrl!(link);
    const container = document.createElement('div');
    const render = () =>
      offering.tool.renderControls!(
        container,
        settings,
        (update) => {
          settings = (update as (s: TermSettings) => TermSettings)(settings);
          render();
        },
        data,
        () => {},
      );
    render();
    return () => {
      vi.runAllTimers();
      return [
        ...container.querySelectorAll<HTMLButtonElement>('#search-offers:not([hidden]) button'),
      ];
    };
  }
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    offering.tool.destroy!();
    vi.useRealTimers();
  });

  it('replace the word typed when clicked, matched as a new word is', () => {
    const offers = draw({ search: 'gama', mode: 'w' });
    expect(offers().map((b) => b.textContent)).toEqual(['gamma', 'gammas']);

    offers()[0].click();
    expect(offering.tool.settingsToUrl!(settings)).toEqual({ search: 'gamma' });
    expect(offers()).toEqual([]);
  });

  it('are left out while another term finds something', () => {
    expect(draw({ search: 'gama,delta' })()).toEqual([]);
  });

  it('replace only the word they are for', () => {
    const offers = draw({ search: 'gama,zzz' });
    offers()[0].click();
    expect(settings.terms.map((t) => t.text)).toEqual(['gamma', 'zzz']);
  });
});
