// Echoes: each verse colored by how far away the verses that share a phrase with it are.

import {
  type Color,
  type TextRange,
  brighten,
  colorToCss,
  joinAdjacent,
  memoByValue,
  memoByValueAndKey,
} from '@torahmap/utils';
import { rowFor } from '@torahmap/kit/controls/keys.ts';
import { type GrownPointer, type Pointer, squareCenter } from '@torahmap/engine';
import './echoes.css';
import type { Focus, Overlay, UrlParamValues } from '@torahmap/kit/contracts/overlay.ts';
import { HEBREW, type TextLanguage } from '@torahmap/kit/controls/language.ts';
import { optional } from '@torahmap/kit/data/files.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { legendCaption } from './legend.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { needsDrawing } from './drawnFor.ts';
import { getDefaultColor } from '../baseColor.ts';
import { readingOrder, type Place } from '../books.ts';
import { verseRef } from '@torahmap/link/tanakh';
import { ECHO_WORDS, ECHOES } from '@torahmap/overlay-catalog';
import { ECHOES_FILE, echoRun, echoesAt, type EchoesFile } from './echoes/data.ts';
import { DISTANCE_STEPS, distanceStep } from './echoes/distance.ts';
import { type Alignment, translate } from '../alignment.ts';
import { getVerseText, TEXTS_FILE, type VerseTexts } from '../verseTexts.ts';
import { type Parse, wordsRead } from '../search/dictionary.ts';
import { SEARCH_FILES } from '../search/data.ts';
import type { LexiconFile } from '../search/search.ts';
import { dictionaryWords, sharedStretches } from './echoes/words.ts';

export interface EchoesSettings {
  /** The words in a row two verses share to be echoes. */
  words: number;
}

export interface EchoesData {
  echoes: EchoesFile;
  // Only the marked text and the list of parallels need the texts; the colors come before them.
  texts: VerseTexts | null;
  // The marks need both to fall on the dictionary words the echoes were found on; until they
  // land, they fall on words spelled alike.
  parse: Parse | null;
  lexicon: LexiconFile | null;
  // Marks the translation of what the Hebrew shares.
  alignment: Alignment | null;
}

/** A verse's echoes, and the ids of it and them, by verse id; null for a verse with none. */
interface Echoes {
  places: Place[];
  matches: Set<string>;
}

const echoesCache = memoByValue((_data: EchoesData) => new Map<string, Echoes | null>());

function echoesOf(data: EchoesData, settings: EchoesSettings, verse: TanakhLayout): Echoes | null {
  const cache = echoesCache(data);
  const key = `${settings.words} ${verse.id}`;
  if (cache.has(key)) return cache.get(key)!;
  const { places: all, positions } = readingOrder();
  const position = positions.get(verse.id)!;
  const places = echoesAt(data.echoes, position, settings.words).map(([other]) => all[other]);
  const found = places.length
    ? { places, matches: new Set([verse.id, ...places.map(({ id }) => id)]) }
    : null;
  cache.set(key, found);
  return found;
}

/** The verse, if it has echoes. */
const withEchoes = (
  data: EchoesData,
  settings: EchoesSettings,
  verse: TanakhLayout | null,
): TanakhLayout | null => (verse && echoesOf(data, settings, verse) ? verse : null);

/** Whether moving the pointer or the pin from one verse to the other changes the colors: only echoes show. */
const echoesDiffer = (
  before: TanakhLayout | null,
  after: TanakhLayout | null,
  settings: EchoesSettings,
  data: EchoesData,
): boolean => withEchoes(data, settings, before)?.id !== withEchoes(data, settings, after)?.id;

/**
 * The verse whose echoes the map shows, of the hovered and the pinned one. A pinned verse keeps
 * the focus, and the pointer compares it with one of its echoes.
 */
function focusedVerse(
  data: EchoesData,
  settings: EchoesSettings,
  hovered: TanakhLayout | null,
  pinned: TanakhLayout | null,
): TanakhLayout | null {
  return withEchoes(data, settings, pinned) ?? withEchoes(data, settings, hovered);
}

// While a verse is focused, the others go this far toward a dark blue-gray.
const OUT_OF_FOCUS: Color = [0.2, 0.24, 0.34];
const OUT_OF_FOCUS_SHARE = 0.6;

function outOfFocus(color: Color): Color {
  return color.map((c, i) => c + (OUT_OF_FOCUS[i] - c) * OUT_OF_FOCUS_SHARE) as Color;
}

// While a verse is focused, every verse that is neither it nor an echo keeps this share of its
// brightness, so the grown pointers stand clear of them. Picked by eye.
const UNFOCUSED_BRIGHTNESS = 0.45;

// A verse without echoes keeps the map's gray pattern at this share of its brightness, so the
// palest distance step stands out from it.
const PLAIN_BRIGHTNESS = 0.6;
// Short of full white, which outshines the verse's lit echoes.
const FOCUSED_VERSE: Color = [0.85, 0.85, 0.85];

// The focused verse's echoes go this far toward white, so the darkest distance step still stands out.
const LIT_SHARE = 0.35;

const lit = (color: Color): Color => color.map((c) => c + (1 - c) * LIT_SHARE) as Color;

// How far a pointer reaches toward an echo, in map units (a cell is SQUARE_SIZE): farther toward another
// section of the Tanakh.
const POINTER_LENGTH = 10;
const POINTER_LENGTH_FAR = 14;
// A verse with more pointers than this draws them shorter, by the fourth root of how many more, so a
// formula's fan of seventy does not drown the verses with one or two.
const FULL_LENGTH_POINTERS = 12;
// The rest of the focused verse's run of parallels is drawn this much fainter than its own echoes.
const RUN_OPACITY = 0.55;
// While the focused verse is compared with one echo, every grown pointer but the pair's is this faint.
const NOT_COMPARED_OPACITY = 0.25;
// The key of the pointer from one reading-order position toward another.
const pairKey = (from: number, to: number) => `${from} ${to}`;

// An echo has no direction, so each pair bows to the left going from its end nearer the left of
// the map, and its two pointers draw one curve.
const leftOf = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  a.x < b.x || (a.x === b.x && a.y < b.y);

/** Every echo's pointer, and where each sits in the list, by the positions it joins. */
const echoPointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((data: EchoesData, words: number) => {
    const { places, positions } = readingOrder();
    const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));
    const far = DISTANCE_STEPS.length - 1;
    const pointers: Pointer[] = [];
    const at = new Map<string, number>();
    for (const { id } of items) {
      const position = positions.get(id)!;
      const drawn = echoesAt(data.echoes, position, words)
        .map(([other]) => ({
          other,
          to: centers.get(places[other].id),
          step: distanceStep(places[position], places[other]),
        }))
        .flatMap((echo) => (echo.to ? [{ ...echo, to: echo.to }] : []));
      const shorter = Math.min(1, (FULL_LENGTH_POINTERS / drawn.length) ** 0.25);
      for (const { other, to, step } of drawn) {
        at.set(pairKey(position, other), pointers.length);
        const from = centers.get(id)!;
        pointers.push({
          from,
          to,
          bow: leftOf(from, to) ? 1 : -1,
          length: (step === far ? POINTER_LENGTH_FAR : POINTER_LENGTH) * shorter,
          color: DISTANCE_STEPS[step].color,
        });
      }
    }
    return { pointers, at };
  }),
);

/**
 * The focused verse's run of parallels, each pair grown to meet; its own echoes brightest, or
 * while it is compared with one echo, that pair alone.
 */
function grownEchoPointers(
  items: TanakhLayout[],
  data: EchoesData,
  settings: EchoesSettings,
  focus: Focus<TanakhIdentity>,
): GrownPointer[] {
  const focused = focusedVerse(data, settings, focus.hovered, focus.pinned);
  if (!focused) return [];
  const { positions } = readingOrder();
  const focusedAt = positions.get(focused.id)!;
  const { at } = echoPointerList(items)(data, settings.words);
  const compared = focus.compared && positions.get(focus.compared.id);
  const comparedAt = compared != null && at.has(pairKey(focusedAt, compared)) ? compared : null;
  return echoRun(data.echoes, focusedAt, settings.words).flatMap(([a, b]) => {
    const own = a === focusedAt || b === focusedAt;
    const opacity =
      comparedAt === null
        ? own
          ? 1
          : RUN_OPACITY
        : own && (a === comparedAt || b === comparedAt)
          ? 1
          : NOT_COMPARED_OPACITY;
    return [at.get(pairKey(a, b)), at.get(pairKey(b, a))]
      .filter((index) => index !== undefined)
      .map((index) => ({ index, opacity }));
  });
}

export const echoesOverlay: Overlay<TanakhIdentity, EchoesSettings, EchoesData> = {
  ...ECHOES,
  data: {
    echoes: ECHOES_FILE,
    texts: optional(TEXTS_FILE),
    parse: SEARCH_FILES.parse,
    lexicon: optional(SEARCH_FILES.lexicon),
    alignment: SEARCH_FILES.alignment,
  },

  settingsFromUrl(params: UrlParamValues<typeof ECHOES.urlParams>): EchoesSettings {
    return { words: Number(params.words) };
  },

  settingsToUrl(settings: EchoesSettings): Record<string, string> {
    return { words: String(settings.words) };
  },

  renderControls(container, settings, onChange) {
    if (!container.querySelector('input')) {
      container.innerHTML =
        `<label class="echo-words"><span class="echo-words-label"></span>` +
        `<input type="range" min="${ECHO_WORDS[0]}" max="${ECHO_WORDS[ECHO_WORDS.length - 1]}" step="1"></label>`;
      container.querySelector('input')!.addEventListener('input', (event) => {
        const words = Number((event.target as HTMLInputElement).value);
        onChange((current) => ({ ...current, words }));
      });
    }
    container.querySelector('.echo-words-label')!.textContent =
      `Shared phrase: at least ${settings.words} words in a row`;
    container.querySelector('input')!.value = String(settings.words);
  },

  // A verse with echoes wears the color of its farthest one; one without keeps the plain gray. With
  // a verse focused, it is pale gray, its echoes are lit and every other verse goes out of focus
  // and dims; while it is compared with one echo, only that one is lit.
  // The matches stay visible zoomed out, as search matches do, and ring when zoomed in.
  pictureFor({ items, settings, data, focus }) {
    const { places, positions } = readingOrder();
    const farthestEcho = (id: string): Color | null => {
      const position = positions.get(id)!;
      const echoes = echoesAt(data.echoes, position, settings.words);
      if (echoes.length === 0) return null;
      const from = places[position];
      const farthest = Math.max(...echoes.map(([other]) => distanceStep(from, places[other])));
      return DISTANCE_STEPS[farthest].color;
    };
    const focused = focusedVerse(data, settings, focus.hovered, focus.pinned);
    const matches = focused && echoesOf(data, settings, focused)!.matches;
    const colors = items.map(({ id }, i) => {
      if (id === focused?.id) return FOCUSED_VERSE;
      const color = farthestEcho(id);
      const resting = color ?? brighten(getDefaultColor(i), PLAIN_BRIGHTNESS);
      if (!matches) return resting;
      if (!matches.has(id))
        return brighten(color ? outOfFocus(color) : resting, UNFOCUSED_BRIGHTNESS);
      return !focus.compared || id === focus.compared.id ? lit(resting) : resting;
    });
    const standout = items.map(({ id }) => !!matches?.has(id));
    return { colors, standout, halo: standout };
  },

  pointersFor({ items, settings, data }) {
    return echoPointerList(items)(data, settings.words).pointers;
  },

  grownPointersFor({ items, settings, data, focus }) {
    return grownEchoPointers(items, data, settings, focus);
  },

  renderFocus(container, hovered, pinned, settings, data, travelTo, compare) {
    const focus = focusedVerse(data, settings, hovered, pinned);
    if (!focus) {
      container.replaceChildren();
      return;
    }
    // A click on a parallel of the pinned verse holds the two for comparison before it travels.
    const compares = compare && pinned?.id === focus.id;
    const drawnFor = [
      focus.id,
      settings.words,
      data,
      travelTo,
      compares && compare.hover,
      compares && compare.hold,
    ];
    if (needsDrawing(container, drawnFor)) {
      const focused = document.activeElement as HTMLElement | null;
      const focusedVerse = container.contains(focused) ? focused?.dataset.verse : undefined;
      container.replaceChildren(
        parallelList(focus, settings, data, (id, held) => {
          if (compares && id !== focus.id && !held) return compare.hold(id);
          // Traveling redraws the list, and the row under the pointer never sees it leave.
          if (compares) compare.hover(null);
          travelTo(id);
        }),
      );
      if (compares) {
        for (const row of parallelRows(container)) {
          if (row.dataset.verse === focus.id) continue;
          const over = () => compare.hover(row.dataset.verse!);
          const off = () => compare.hover(null);
          row.addEventListener('mouseenter', over);
          row.addEventListener('focus', over);
          row.addEventListener('mouseleave', off);
          row.addEventListener('blur', off);
        }
      }
      // Focus stays on its verse's row, else the list's own verse; a parallel gone to heads the new list.
      if (focusedVerse) {
        const row = (verse: string) =>
          container.querySelector<HTMLElement>(`.parallel-list [data-verse="${verse}"]`);
        (row(focusedVerse) ?? row(focus.id))?.focus();
      }
    }
    for (const row of parallelRows(container)) {
      const names = (verse: TanakhLayout | null | undefined) =>
        !!compares && row.dataset.verse === verse?.id;
      row.classList.toggle(COMPARED_ROW, names(compare?.compared));
      row.classList.toggle(HELD_ROW, names(compare?.held));
    }
  },

  hoverChangesPicture: echoesDiffer,
  pinChangesPicture: echoesDiffer,

  renderLegend(container, _settings, data) {
    if (!data) {
      container.innerHTML = '';
      return;
    }
    container.replaceChildren(...swatchList(DISTANCE_STEPS));
    container.insertAdjacentHTML(
      'beforeend',
      [`Color: how far away the farthest echo is`, `Gray: no echo`].map(legendCaption).join(''),
    );
  },

  summary() {
    return {
      swatches: DISTANCE_STEPS.map(({ color, name }) => [{ color: colorToCss(color), name }]),
    };
  },

  getHoverInfo(verse, settings, data) {
    const count = echoesAt(
      data.echoes,
      readingOrder().positions.get(verse.id)!,
      settings.words,
    ).length;
    if (count === 0) return null;
    return `Shares a phrase with ${count} other ${count === 1 ? 'verse' : 'verses'}`;
  },

  // One color for every shared word; the stretch is marked whole, spaces and all. The English is
  // marked where it translates one, as a translation.
  highlightItemText(verse, text: string, language: TextLanguage, settings, data): DocumentFragment {
    if (language === HEBREW)
      return markStretches(text, sharedWithEchoes(verse, text, settings, data));
    const both = data.texts && getVerseText(data.texts, verse.book, verse.chapter, verse.verse);
    if (!both) return markRanges(text, []);
    const shared = stretchRanges(both.he, sharedWithEchoes(verse, both.he, settings, data));
    const words = translate(data.alignment, verse.id, both, HEBREW, shared);
    return markRanges(
      text,
      joinAdjacent(text, words).map((range) => ({ ...range, mark: TRANSLATION_MARK })),
    );
  },

  comparesWith(pinned, other, settings, data) {
    return other.id !== pinned.id && !!echoesOf(data, settings, pinned)?.matches.has(other.id);
  },

  // The phrase the two share is marked in both; what else the pinned verse shares keeps a
  // fainter mark.
  compareTexts(pinned, compared, [pinnedText, comparedText], settings, data) {
    const ours = wordsOf(data, pinned, pinnedText);
    const theirs = wordsOf(data, compared, comparedText);
    return [
      markStretches(
        pinnedText,
        sharedStretches(ours, [theirs], settings.words),
        sharedWithEchoes(pinned, pinnedText, settings, data),
      ),
      markStretches(comparedText, sharedStretches(theirs, [ours], settings.words)),
    ];
  },
};

/** A verse's words as the echoes were found on them, given its Hebrew. */
const wordsOf = (data: EchoesData, verse: Place, text: string): string[] =>
  dictionaryWords(
    data.parse && data.lexicon && { parse: data.parse, lexicon: data.lexicon },
    verse.id,
    text,
  );

/** The stretches of a verse's Hebrew that sit in a phrase it shares with one of `others`. */
const sharedWith = (
  data: EchoesData,
  verse: Place,
  text: string,
  others: Place[],
  settings: EchoesSettings,
): number[] =>
  sharedStretches(
    wordsOf(data, verse, text),
    others.map((other) => wordsOf(data, other, textOf(data, other))),
    settings.words,
  );

/** The stretches of a verse's Hebrew that it shares with any of its echoes. */
const sharedWithEchoes = (
  verse: TanakhLayout,
  text: string,
  settings: EchoesSettings,
  data: EchoesData,
): number[] =>
  sharedWith(data, verse, text, echoesOf(data, settings, verse)?.places ?? [], settings);

const COMPARED_ROW = 'parallel-compared';
const HELD_ROW = 'parallel-held';

const parallelRows = (container: HTMLElement) =>
  container.querySelectorAll<HTMLButtonElement>('.parallel-list button');

/** The focused verse among its parallels, in reading order; `click` is told whether the row is held. */
function parallelList(
  focus: TanakhLayout,
  settings: EchoesSettings,
  data: EchoesData,
  click: (id: string, held: boolean) => void,
): HTMLElement {
  const found = echoesOf(data, settings, focus)!;
  const note = document.createElement('div');
  note.className = 'parallel-verses';
  const heading = document.createElement('p');
  heading.textContent = `Parallel verses (${found.places.length})`;
  const list = document.createElement('div');
  list.className = 'parallel-list';
  const { positions } = readingOrder();
  const inOrder = [...found.places, focus].sort(
    (a, b) => positions.get(a.id)! - positions.get(b.id)!,
  );
  for (const place of inOrder) {
    const row = document.createElement('button');
    row.type = 'button';
    row.dataset.verse = place.id;
    const ref = document.createElement('span');
    ref.className = 'parallel-ref';
    ref.textContent = verseRef(place);
    const quote = document.createElement('span');
    quote.className = 'parallel-quote';
    quote.dir = 'auto';
    const he = textOf(data, place);
    // A parallel is marked against the focused verse, the focused verse against its parallels.
    const partners = place.id === focus.id ? found.places : [focus];
    quote.append(markStretches(he, sharedWith(data, place, he, partners, settings)));
    row.append(ref, quote);
    row.classList.toggle('parallel-source', place.id === focus.id);
    row.addEventListener('click', () => click(place.id, row.classList.contains(HELD_ROW)));
    list.appendChild(row);
  }
  list.addEventListener('keydown', (e) => {
    const next = rowFor(e.key, e.target as Element);
    if (!(next instanceof HTMLElement)) return;
    e.preventDefault();
    next.focus();
  });
  note.append(heading, list);
  return note;
}

const textOf = (data: EchoesData, verse: TanakhIdentity): string =>
  (data.texts && getVerseText(data.texts, verse.book, verse.chapter, verse.verse))?.he ?? '';

const MARK = 'shared-run';
const FAINTER_MARK = `${MARK} fainter`;
const TRANSLATION_MARK = 'translation echoes-translation';

/**
 * The text with each stretch, as start, end pairs of word numbers, marked whole; the `fainter`
 * stretches in a fainter mark where no other covers them.
 */
function markStretches(
  text: string,
  stretches: readonly number[],
  fainter: readonly number[] = [],
): DocumentFragment {
  const read = stretches.length || fainter.length ? wordsRead(text) : [];
  const marks: (string | null)[] = read.map(() => null);
  for (const [list, mark] of [
    [fainter, FAINTER_MARK],
    [stretches, MARK],
  ] as const) {
    for (let i = 0; i < list.length; i += 2) marks.fill(mark, list[i], list[i + 1]);
  }
  const ranges: MarkedRange[] = [];
  for (let first = 0, end; first < marks.length; first = end) {
    end = first + 1;
    while (marks[end] === marks[first]) end++;
    const mark = marks[first];
    if (mark) ranges.push({ start: read[first].start, end: read[end - 1].end, mark });
  }
  return markRanges(text, ranges);
}

interface MarkedRange extends TextRange {
  mark: string;
}

/** Where stretches, as start, end pairs of word numbers, fall in the Hebrew. */
function stretchRanges(hebrew: string, stretches: readonly number[]): TextRange[] {
  const read = stretches.length ? wordsRead(hebrew) : [];
  return stretches.flatMap((first, i) =>
    i % 2 ? [] : [{ start: read[first].start, end: read[stretches[i + 1] - 1].end }],
  );
}

/** The text with each range, in order, in its mark. */
function markRanges(text: string, ranges: readonly MarkedRange[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  let at = 0;
  for (const { start, end, mark: className } of ranges) {
    const mark = document.createElement('mark');
    mark.className = className;
    mark.textContent = text.slice(start, end);
    fragment.append(text.slice(at, start), mark);
    at = end;
  }
  fragment.append(text.slice(at));
  return fragment;
}
