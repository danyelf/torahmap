// A text's search over its own items: the term list a reader types, what it
// finds, and the panel, colors, marks and link that show it.
//
// The term list is the search's settings, and the app holds it: every member
// here is handed the list and none keeps one. Which row the reader is working
// in is presentation, not a setting, so each search holds its own.
import {
  colorToCss,
  debounce,
  isSearchableWord,
  memoByValue,
  type Color,
  type TextRange,
} from '@torahmap/utils';
import type { SearchTelemetry, SearchTool } from '@torahmap/kit/contracts/search.ts';
import { TERM_PALETTE } from '@torahmap/kit/picks/palette.ts';
import type {
  Credit,
  FileNames,
  SettingsUpdate,
  UrlParamSpec,
  UrlParamValues,
} from '@torahmap/kit/contracts/overlay.ts';
import type { TextLanguage } from '@torahmap/kit/controls/language.ts';
import { OFFER_DELAY_MS } from './constants.ts';
import type { ExtraMode } from './extraMode.ts';
import './search.css';
import { highlightTerms, termMatches, type TermMatcher, type TranslationsOf } from './highlight.ts';
import type { SearchLanguage } from './language.ts';
import { createResultsList, searchRow, type ResultsView } from './resultsList.ts';
import { mountTermRows, type TermRows } from './termRows.ts';
import {
  byExtra,
  excerptOf,
  matcherOf,
  modeIn,
  resultsOf,
  type SearchContext,
} from './searching.ts';
import { NO_TELEMETRY } from './telemetry.ts';
import {
  addTerm,
  applyModes,
  colorIndexAt,
  encodeModes,
  languageOf,
  MAX_TERMS,
  parseSearchTerms,
  setMode,
  setTermText,
  type SearchTerm,
} from './terms.ts';
import {
  displayedText,
  matchingTermsOf,
  type SearchResult,
  type Snippet,
  type TextIndex,
} from './textIndex.ts';
import type { MatchMode } from './matching.ts';

/**
 * A list of terms, each with its own text, its own color and its own way of
 * being matched. There is always at least one, possibly empty, so the panel
 * always has somewhere to type.
 *
 * A term's color is not in the URL: it survives a neighbor being removed, so
 * the list itself is the setting rather than the URL values it is written as.
 */
export interface TermSettings {
  readonly terms: SearchTerm[];
}

export interface TermSearchSpec<D, X> {
  /** A term is in the first of these that claims it, else the last. */
  languages: readonly SearchLanguage[];
  /** The files search reads, as SearchTool's `data`. */
  data: FileNames<D>;
  /** The items, folded for matching. The same files must give the same object. */
  index(data: D): TextIndex;
  /** What a result is called: 'verse', 'verses'. */
  noun: { one: string; many: string };
  /** The whole an item belongs to, by key and name, when counts should say how many wholes match. */
  countedAs?: { noun: { one: string; many: string }; of(id: string): string };
  placeholder: string;
  description: string;
  credits?: readonly Credit[];
  /** Every link key the search reads: TERM_SEARCH_PARAMS, plus the extra mode's. */
  urlParams: readonly UrlParamSpec[];
  extra?: ExtraMode<X, D>;
  /**
   * The words of an item's other text that translate `ranges` of its text in the language whose
   * id is `from`, a range to a word. With it, what a term matches in one language is marked,
   * dimmer, in the other.
   */
  translate?(data: D, itemId: string, from: string, ranges: readonly TextRange[]): TextRange[];
  /** How a term is matched while the reader has not said and the extra mode does not claim it: substring unless given. */
  defaultMode?: MatchMode;
  /** As SearchTool's `filesNow`. */
  filesNow?(settings: TermSettings): readonly string[];
  /**
   * Whether going from `before` to `after` can change only what result rows quote, so while
   * they find the same items the rows are quoted again in place.
   */
  onlyQuotesChange?(before: D, after: D): boolean;
  /** Words to offer in place of `typed`, asked for only when the whole search finds nothing. */
  wordsToTry?(data: D, typed: string): readonly string[];
  /** What records the search, built from what it counts. */
  telemetry?(search: SearchCounts<D>): SearchTelemetry<TermSettings, D>;
}

/** What a search says of each of its terms. */
export interface SearchCounts<D> {
  /** How many items (or wholes, when the search counts those) one term accounts for on its own, or null when it is not being searched. */
  hitCount(data: D, settings: TermSettings, term: SearchTerm): number | null;
  /** A term's mode, the extra mode clamped where it cannot apply. */
  modeOf(data: D | null, term: SearchTerm): string;
}

/** What a term list finds: the terms searched, and the items they match. */
interface Search {
  /** The terms the search actually runs, in order (see activeTerms). */
  active: SearchTerm[];
  results: SearchResult[];
  /** Item id to the positions, among the searched terms, of the terms it matches. */
  matchingTerms: Map<string, number[]>;
}

const NO_SEARCH: Search = { active: [], results: [], matchingTerms: new Map() };

/** The terms the search runs: those holding a word, not a single letter. */
export function activeTerms(settings: TermSettings): SearchTerm[] {
  return settings.terms.filter((t) => isSearchableWord(t.text));
}

/** Terms holding something, including ones too short to search on. */
function typedTerms(settings: TermSettings): SearchTerm[] {
  return settings.terms.filter((t) => t.text.trim().length > 0);
}

/**
 * Is there a color left for another word?
 *
 * Asked before a click is offered, so the panel can say the palette is full
 * rather than showing a button that would quietly do nothing.
 */
export function canAddTerm(settings: TermSettings): boolean {
  return typedTerms(settings).length < MAX_TERMS;
}

/**
 * The terms with `text` added, matched as `mode`, with `chosen` for the extra mode, and the id of
 * the term that holds it; null when the palette is full. Fills the empty row, wherever it is,
 * rather than leave it above the new word; it keeps its place in the list.
 */
export function withTermAdded(
  settings: TermSettings,
  text: string,
  mode: string,
  chosen: readonly string[] | null,
): { terms: SearchTerm[]; id: string } | null {
  if (!canAddTerm(settings)) return null;

  let terms = settings.terms;
  const empty = terms.find((term) => term.text.trim() === '');
  let id: string;
  if (empty) {
    id = empty.id;
    terms = setTermText(terms, id, text);
  } else {
    terms = addTerm(terms, text);
    id = terms[terms.length - 1].id;
  }

  terms = setMode(terms, id, mode);
  if (chosen) terms = terms.map((t) => (t.id === id ? { ...t, chosen: [...chosen] } : t));
  return { terms, id };
}

/** Terms that search on nothing: one empty box to type in. */
const noTerms = (): SearchTerm[] => addTerm([], '');

/** The terms a link describes, with its modes and the extra mode's choices laid over them. */
export function termsFromUrl<X, D>(params: UrlParamValues, extra?: ExtraMode<X, D>): SearchTerm[] {
  let terms = parseSearchTerms(params.search ?? '').reduce(
    (list, text) => addTerm(list, text),
    [] as SearchTerm[],
  );
  if (terms.length === 0) terms = noTerms();
  if (params.mode) terms = applyModes(terms, params.mode, extra);
  const chosen = extra?.param && params[extra.param.key];
  if (extra?.param && chosen) terms = extra.param.read(terms, chosen);
  return terms;
}

/** Whether the search has a term it searches on. */
export function isSearching(settings: TermSettings): boolean {
  return activeTerms(settings).length > 0;
}

/** A search, and the members a text needs beside the tool itself. */
export interface TermSearch<I extends { id: string }, D, X> extends SearchCounts<D> {
  tool: SearchTool<I, TermSettings, D>;
  /** Hand the search its items and what a result click does with one. */
  configure(items: readonly I[], onSelect: (item: I) => void): void;
  /** The items these settings find, as the map colors them. */
  resultsFor(data: D, settings: TermSettings): SearchResult[];
  /** A result row's quotation of its item for `term`, as the panel quotes it. */
  excerptFor(data: D, result: SearchResult, term: SearchTerm): Snippet | null;
  /**
   * The search with `text` added as a term matched as `mode`, with `chosen` for the extra mode, or
   * null when the palette is full. Fills the empty row if there is one, and opens the row it fills.
   */
  addTermOrFill(
    settings: TermSettings,
    text: string,
    mode: string,
    chosen: readonly string[] | null,
  ): TermSettings | null;
  /** What the extra mode works from, built from search's files. */
  extraOf(data: D): X | null;
}

export function createTermSearch<I extends { id: string }, D, X = never>(
  spec: TermSearchSpec<D, X>,
): TermSearch<I, D, X> {
  const { languages, extra, countedAs } = spec;
  const noun = countedAs?.noun ?? spec.noun;
  /** The first result of each whole, when the search counts wholes; else every result. */
  const onePerWhole = (results: SearchResult[]): SearchResult[] => {
    if (!countedAs) return results;
    const seen = new Set<string>();
    return results.filter((r) => {
      const whole = countedAs.of(r.id);
      if (seen.has(whole)) return false;
      seen.add(whole);
      return true;
    });
  };
  const countOf = (results: SearchResult[]): number => onePerWhole(results).length;
  /** What the extra mode last built from, for the summary, which must not build it: it is read on every file landing. */
  let lastBuilt: X | null = null;
  const extraOf = (data: D): X | null => (lastBuilt = extra?.build?.(data) ?? null);
  const contextOf = (x: X | null): SearchContext<X> => ({
    languages,
    extra,
    x,
    defaultMode: spec.defaultMode,
  });
  const contextFor = (data: D | null) => contextOf(data ? extraOf(data) : null);
  const modeOf = (data: D | null, term: SearchTerm) => modeIn(contextFor(data), term);

  let items: readonly I[] = [];
  let onSelect: ((item: I) => void) | null = null;
  /** The row the reader last opened. Read through `openTerm`. */
  let openTermId: string | null = null;
  /** Whether the reader is working in the rows. While not, they fold. */
  let working = false;
  /** The folded row the list still answers for, because the reader went from it to the list. */
  let keptTermId: string | null = null;
  /** Whether the reader has touched the list since a row opened: a scroll before that is the browser's. */
  let listTouched = false;

  function open(id: string | null): void {
    openTermId = id;
    working = true;
    listTouched = false;
  }

  // Per text index and extra data, then per settings: the same settings with
  // other data are another search. Every function in terms.ts returns a new
  // list, so settings are never edited in place.
  const NO_EXTRA = {};
  const searches = memoByValue((index: TextIndex) =>
    memoByValue((key: object) =>
      memoByValue((settings: TermSettings): Search => {
        const x = key === NO_EXTRA ? null : (key as X);
        const active = activeTerms(settings);
        if (active.length === 0) return { active, results: [], matchingTerms: new Map() };
        const results = resultsOf(index, active, contextOf(x));
        return { active, results, matchingTerms: matchingTermsOf(results) };
      }),
    ),
  );

  /** The search these settings run; with no word typed, the empty one, building nothing. */
  /** What highlightTerms and termMatches take after the text: the language, the active terms and the item's matcher. */
  function searched(
    item: I,
    language: TextLanguage,
    settings: TermSettings,
    data: D,
  ): [SearchLanguage, SearchTerm[], TermMatcher] {
    const textLanguage = languages.find((l) => l.id === language) ?? languages[0];
    return [textLanguage, searchFor(data, settings).active, matcherOf(contextFor(data), item.id)];
  }

  /** What the active terms claim in the item's other languages, carried into `language`. */
  function translationsInto(item: I, language: TextLanguage, data: D): TranslationsOf | undefined {
    const { translate } = spec;
    if (!translate) return undefined;
    return (claimed) =>
      languages
        .filter((other) => other.id !== language)
        .flatMap((other) => {
          const text = displayedText(spec.index(data), item.id, other);
          return text ? translate(data, item.id, other.id, claimed(text, other)) : [];
        });
  }

  // The same items, each matched by the same terms.
  function sameFinds(a: Search, b: Search): boolean {
    const termsOf = (s: Search, id: string) => s.matchingTerms.get(id)?.join() ?? '';
    return (
      a.results.length === b.results.length &&
      a.results.every((r, i) => r.id === b.results[i].id && termsOf(a, r.id) === termsOf(b, r.id))
    );
  }

  function searchFor(data: D, settings: TermSettings): Search {
    if (typedTerms(settings).length === 0) return NO_SEARCH;
    const x = extraOf(data);
    return searches(spec.index(data))((x ?? NO_EXTRA) as object)(settings);
  }

  /** The row the reader last opened while it still exists, otherwise the first. */
  function lastOpened(settings: TermSettings): SearchTerm | undefined {
    return settings.terms.find((t) => t.id === openTermId) ?? settings.terms[0];
  }

  /**
   * The row the reader is working in: the one they opened while it still exists,
   * otherwise the first. None while they are working elsewhere, except that an
   * empty row stays open as the box to type in.
   *
   * Derived on every read rather than repaired in one place, so the list, the
   * caption and the rows cannot disagree about which row is open depending on
   * the order they are drawn in. A restored list has new ids, so it opens on its
   * first row without anything resetting the choice, unless it holds the same
   * word in the same place (see `followTerm`).
   */
  function openTerm(settings: TermSettings): SearchTerm | undefined {
    const term = lastOpened(settings);
    return working || !term?.text.trim() ? term : undefined;
  }

  /** Point at the same word when Back or a link builds the search again with new ids. */
  function followTerm(before: TermSettings, after: TermSettings): void {
    const follow = (id: string | null): string | null => {
      if (after.terms.some((t) => t.id === id)) return id;
      const index = activeTerms(before).findIndex((t) => t.id === id);
      const same = activeTerms(after)[index];
      return same?.text === activeTerms(before)[index]?.text ? (same?.id ?? id) : id;
    };
    openTermId = follow(openTermId);
    keptTermId = follow(keptTermId);
  }

  /**
   * Where the term the list answers for sits among the terms being searched: the
   * open row's, or the one the reader went to the list from. -1 when there is
   * none or it has nothing to search on — an empty box, or a single letter.
   *
   * Results name a term by its position in the searched list, which is not its
   * position among the rows on screen.
   */
  function listedTermIndex(settings: TermSettings): number {
    const listed = openTerm(settings) ?? settings.terms.find((t) => t.id === keptTermId);
    return listed ? activeTerms(settings).indexOf(listed) : -1;
  }

  /**
   * The items the list shows: the ones the listed word accounts for, else every
   * word's. A row with nothing to search on narrows nothing, or clicking "add a
   * word" would empty the list.
   */
  function resultsForList(data: D, settings: TermSettings): SearchResult[] {
    const { results } = searchFor(data, settings);
    const index = listedTermIndex(settings);
    if (index === -1) return results;

    return results.filter((result) => result.matchingTerms.some((m) => m.termIndex === index));
  }

  /**
   * Takes the term, not a row number: results name a term by its position among
   * the terms being searched, and a row holding nothing, or one letter, has no
   * position there.
   */
  function hitCount(data: D, settings: TermSettings, term: SearchTerm): number | null {
    const { active, results } = searchFor(data, settings);
    const index = active.indexOf(term);
    if (index === -1) return null;

    return countOf(results.filter((r) => r.matchingTerms.some((m) => m.termIndex === index)));
  }

  // The controls on screen: their elements, where they send a change, and the
  // settings they show. `shown` is display state, for redrawing the rows when the
  // reader opens one; a change is always worked out from the settings the app
  // holds when it applies it, never from `shown`.
  type SettingsChange = (update: SettingsUpdate<TermSettings>) => void;
  let searchResults: HTMLDivElement | null = null;
  let searchHitCaption: HTMLDivElement | null = null;
  let searchOffers: HTMLDivElement | null = null;
  let searchClear: HTMLButtonElement | null = null;
  let requestChange: SettingsChange | null = null;
  let shown: TermSettings | null = null;
  let shownData: D | null = null;
  let rows: TermRows | null = null;
  let watchingLeave: AbortController | null = null;
  const resultsList = createResultsList<SearchResult>();
  /** What the list is drawn from, kept to quote it again. */
  let listed: ResultsView | null = null;

  /**
   * The one number the term rows cannot show: how many items the search finds
   * altogether. Each row carries its own count; this is their union.
   */
  function updateHitCaption(settings: TermSettings, data: D | null): void {
    if (!searchHitCaption) return;
    if (!data) {
      searchHitCaption.textContent = '';
      return;
    }
    const { active, results } = searchFor(data, settings);
    const total = countOf(results);

    let message: string;
    if (active.length > 0 && results.length > 0) {
      message = `${total} matching ${noun.many}`;
    } else if (active.length > 0) {
      message = `No matching ${noun.many}`;
    } else if (typedTerms(settings).length > 0) {
      message = 'Type at least 2 characters per term';
    } else {
      message = 'Type to search';
    }

    searchHitCaption.textContent = message;
  }

  /** Search for `word` in place of a term's text, matched as a word newly typed is. */
  function takeOffer(id: string, word: string): void {
    requestChange?.(({ terms }) => ({
      terms: setTermText(terms, id, word).map((t) => (t.id === id ? { ...t, mode: null } : t)),
    }));
  }

  /** Take away the offers for the search before, and offer for this one once the reader pauses. */
  function renderOffers(): void {
    if (searchOffers) searchOffers.hidden = true;
    offerWhenSettled();
  }

  /** Below the caption of a search that found nothing, what else to try for the listed word, or the first. */
  const offerWhenSettled = debounce(() => {
    if (!searchOffers || !shown || !shownData) return;
    const { active, results } = searchFor(shownData, shown);
    if (active.length === 0 || results.length > 0) return;
    const term = active[listedTermIndex(shown)] ?? active[0];
    const words = spec.wordsToTry?.(shownData, term.text) ?? [];
    searchOffers.hidden = words.length === 0;
    searchOffers.replaceChildren(
      'Try',
      ...words.map((word) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = word;
        button.addEventListener('click', (e) => {
          takeOffer(term.id, word);
          // The button is gone. A tap keeps out of the box, which would raise the phone's keyboard.
          if (e.detail === 0) {
            openRow(term.id);
            rows?.selectOpen();
          }
        });
        return button;
      }),
    );
  }, OFFER_DELAY_MS);

  const rtl = (term: SearchTerm) => languageOf(languages, term).rtl;

  /** Redraw the list of items for the row the reader is working in. */
  function renderResults(settings: TermSettings, data: D | null): void {
    if (!searchResults) return;

    if (!data) {
      listed = {
        results: [],
        terms: [],
        focus: -1,
        onSelect: showItem,
        snippet: () => null,
        rtl,
      };
      resultsList.render(searchResults, listed.results, searchRow(listed));
      return;
    }

    listed = {
      results: onePerWhole(resultsForList(data, settings)),
      terms: searchFor(data, settings).active,
      focus: listedTermIndex(settings),
      onSelect: showItem,
      snippet: snippetFor(data),
      rtl,
    };
    resultsList.render(searchResults, listed.results, searchRow(listed));
  }

  function snippetFor(data: D): ResultsView['snippet'] {
    return (result, term) => excerptOf(spec.index(data), result, term, contextFor(data));
  }

  /**
   * Apply a change to which row is open, and redraw what follows it.
   *
   * The list is redrawn only when it would list something else, since that
   * scrolls it to the top: the only word's list is the same open or folded.
   */
  function changeOpenRow(change: () => void): void {
    if (!shown) return change();
    const before = openTerm(shown);
    const listed = listedTermIndex(shown);
    change();
    if (openTerm(shown) === before) return;
    rows?.render();
    if (activeTerms(shown).length > 1 && listedTermIndex(shown) !== listed) {
      renderOffers();
      renderResults(shown, shownData);
    }
  }

  function openRow(id: string): void {
    changeOpenRow(() => open(id));
  }

  function foldRows(): void {
    if (working) changeOpenRow(() => ((working = false), (keptTermId = null)));
  }

  /** Fold the rows for a reader who has turned to the list, which stays as it is. */
  function foldForList(): void {
    if (!working) return;
    const left = shown && openTerm(shown);
    changeOpenRow(() => ((working = false), (keptTermId = left?.id ?? null)));
  }

  /**
   * Fold the rows when the reader presses, or moves focus to, anything outside
   * the panel `controls` are in, and when they scroll or click the list.
   */
  function foldOnLeaving(controls: HTMLElement, list: HTMLElement): void {
    // The shell's panel, whose scrollbar and heading are around the controls.
    const panel = controls.closest('#panel') ?? controls;
    watchingLeave?.abort();
    watchingLeave = new AbortController();
    const { signal } = watchingLeave;
    const outside = (target: EventTarget | null) =>
      target instanceof Node && !panel.contains(target);
    // A press as well as focus: pressing the map moves focus to nothing.
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (outside(e.target)) foldRows();
      },
      { capture: true, signal },
    );
    controls.addEventListener(
      'focusout',
      (e) => {
        if (outside(e.relatedTarget)) foldRows();
      },
      { signal },
    );
    // Not the press: folding moves the list, and the click would land on another result.
    list.addEventListener('click', foldForList, { capture: true, signal });
    for (const gesture of ['wheel', 'pointerdown', 'keydown']) {
      list.addEventListener(gesture, () => (listTouched = true), { passive: true, signal });
    }
    // Drawing the list again scrolls it back to 0, which is not the reader scrolling.
    list.addEventListener(
      'scroll',
      () => {
        if (listTouched && list.scrollTop > 0) foldForList();
      },
      { signal },
    );
  }

  /** Hand a clicked result back to the app as the item it names. */
  function showItem(result: SearchResult): void {
    const item = items.find((i) => i.id === result.id);
    if (item && onSelect) onSelect(item);
  }

  /**
   * An item's color given what a term list found: each matching term's own
   * color, split corner to corner when there are several.
   */
  function searchColorAt(item: { id: string }, search: Search): Color | Color[] | null {
    const termIndices = search.matchingTerms.get(item.id);
    if (!termIndices || termIndices.length === 0) return null;

    const colors = termIndices.map((i) => TERM_PALETTE[colorIndexAt(search.active, i)]);
    return colors.length === 1 ? colors[0] : colors;
  }

  function settingsFromUrl(params: UrlParamValues): TermSettings {
    return { terms: termsFromUrl(params, extra) };
  }

  const tool: SearchTool<I, TermSettings, D> = {
    id: 'search',
    name: 'Search',
    description: spec.description,
    ...(spec.credits ? { credits: spec.credits } : {}),

    data: spec.data,

    isSearching,
    hits: (settings, data) => {
      const { matchingTerms } = searchFor(data, settings);
      return items.filter((item) => matchingTerms.has(item.id)).map((item) => item.id);
    },
    ...(spec.filesNow ? { filesNow: spec.filesNow } : {}),
    telemetry: spec.telemetry?.({ hitCount, modeOf }) ?? NO_TELEMETRY,

    prebuild(data) {
      spec.index(data);
      extraOf(data);
    },

    pictureFor({ items: list, settings, data }) {
      const search = searchFor(data, settings);
      return { colors: list.map((item) => searchColorAt(item, search)) };
    },

    urlParams: spec.urlParams,

    settingsFromUrl,

    summary(settings) {
      const context = contextOf(lastBuilt);
      return {
        terms: activeTerms(settings).map((t) => {
          const shown = byExtra(context, t) ? context.extra.shownAs?.(context.x, t) : null;
          return {
            text: t.text.trim(),
            color: colorToCss(TERM_PALETTE[t.colorIndex]),
            ...(shown ? { shown } : {}),
          };
        }),
      };
    },

    settingsToUrl(settings) {
      const active = activeTerms(settings);
      const params: Record<string, string> = {};
      const query = active.map((t) => t.text).join(', ');
      if (query) {
        params.search = query;
        const modes = encodeModes(active, extra);
        if (modes) params.mode = modes;

        const chosen = extra?.param?.write(active);
        if (extra?.param && chosen) params[extra.param.key] = chosen;
      }
      return params;
    },

    renderControls(container, settings, onChange, data) {
      const previous = shown;
      const previousData = shownData;
      shown = settings;
      shownData = data;
      requestChange = onChange;

      if (!searchResults || !container.contains(searchResults)) {
        container.innerHTML = `
          <div id="search-terms"></div>
          <div class="search-actions">
            <button type="button" id="add-term">+ add a word</button>
            <button type="button" id="search-clear-all">Clear</button>
          </div>
          <div id="search-hit-caption"></div>
          <div id="search-offers" hidden></div>
          <div id="search-results" class="results-list results-fill"></div>
        `;

        searchHitCaption = container.querySelector('#search-hit-caption');
        searchOffers = container.querySelector('#search-offers');
        searchResults = container.querySelector('#search-results');
        searchClear = container.querySelector('#search-clear-all');
        searchClear?.addEventListener('click', () => requestChange?.(() => ({ terms: noTerms() })));

        // New controls hold no focus, and nothing of the reader's: they start folded.
        working = false;
        keptTermId = null;
        foldOnLeaving(container, searchResults!);

        rows?.unmount();
        // Nothing is built while no word is typed.
        const rowsExtra = () =>
          shown && shownData && typedTerms(shown).length > 0 ? extraOf(shownData) : null;
        rows = mountTermRows(
          {
            container: container.querySelector('#search-terms'),
            addTermButton: container.querySelector('#add-term'),
          },
          {
            terms: () => shown?.terms ?? [],
            openId: () => (shown ? (openTerm(shown)?.id ?? null) : null),
            extraData: rowsExtra,
            modeOf: (term) => modeIn(contextOf(rowsExtra()), term),
            hitCount: (term) => (shown && shownData ? hitCount(shownData, shown, term) : null),
            edit(change) {
              requestChange?.((current) => ({ terms: change(current.terms) }));
            },
            openRow,
            foldRows,
            addRow() {
              requestChange?.((current) => {
                const terms = addTerm(current.terms, '');
                open(terms[terms.length - 1].id);
                return { terms };
              });
            },
            enterList: (back) =>
              !!searchResults &&
              resultsList.enter(searchResults, () => {
                const term = shown && lastOpened(shown);
                if (term) back(term.id);
              }),
          },
          { languages, extra, placeholder: spec.placeholder },
        );
      } else if (settings === previous && data === previousData) {
        // Nothing has changed, and redrawing the list would scroll it to the top.
        return;
      } else if (
        settings === previous &&
        data &&
        previousData &&
        spec.onlyQuotesChange?.(previousData, data) &&
        sameFinds(searchFor(previousData, settings), searchFor(data, settings))
      ) {
        // Quote the list again in place, so the reader keeps their place in it.
        if (listed) {
          listed = { ...listed, snippet: snippetFor(data) };
          resultsList.redraw(searchResults, searchRow(listed));
        }
        return;
      }

      if (previous) followTerm(previous, settings);
      rows?.render();
      updateHitCaption(settings, data);
      renderOffers();
      renderResults(settings, data);
      if (searchClear) searchClear.disabled = typedTerms(settings).length === 0;
    },

    getHoverInfo(item, settings, data) {
      const { active, matchingTerms } = searchFor(data, settings);
      if (active.length === 0) return null;

      const termIndices = matchingTerms.get(item.id);
      if (!termIndices) return null;

      const context = contextFor(data);
      const named = termIndices.map((i) => {
        const term = active[i];
        if (!byExtra(context, term) || !context.extra.hoverNote) return term.text;
        return context.extra.hoverNote(context.x, term, item.id);
      });

      return `Matches: ${named.join(', ')}`;
    },

    focusBox() {
      changeOpenRow(() => open(openTermId));
      rows?.selectOpen();
    },

    destroy(): void {
      watchingLeave?.abort();
      watchingLeave = null;
      resultsList.detach(searchResults);
      rows?.unmount();
      rows = null;
      searchResults = null;
      searchHitCaption = null;
      searchOffers = null;
      searchClear = null;
      shown = null;
      listed = null;
      shownData = null;
      requestChange = null;
    },

    textMatches(item, text, language: TextLanguage, settings, data) {
      return termMatches(text, ...searched(item, language, settings, data));
    },

    highlightItemText(item, text, language: TextLanguage, settings, data, within) {
      return highlightTerms(
        text,
        ...searched(item, language, settings, data),
        within,
        translationsInto(item, language, data),
      );
    },
  };

  return {
    tool,
    configure(list, select) {
      items = list;
      onSelect = select;
    },
    hitCount,
    modeOf,
    extraOf,
    resultsFor: (data, settings) => searchFor(data, settings).results,
    excerptFor: (data, result, term) => snippetFor(data)(result, term),
    addTermOrFill(settings, text, mode, chosen) {
      const added = withTermAdded(settings, text, mode, chosen);
      if (!added) return null;
      // The word just added is the one the reader is looking at.
      open(added.id);
      return { terms: added.terms };
    },
  };
}
