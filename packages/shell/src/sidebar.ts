// The popup for a square: what the text says of it, marked by the overlay and
// the search, with its words clickable for the search.

import type { MapItem, ScreenPoint, Viewport } from '@torahmap/engine';
import { ENGLISH, HEBREW, type TextLanguage } from './language.ts';
import type { PopupActions, ToolOnMap } from './overlays/types.ts';
import { textWords, wrapWordsInFragment } from './textWords.ts';
import { actAsButton } from './keys.ts';
import { combineMarks } from './textMarks.ts';
import { insertReferences, linkStretches, type TextLink, type TextReference } from './textLinks.ts';
import type { TextRange } from '@torahmap/utils';
import { styleStretches, type TextStyle } from './textStyles.ts';

export type { TextStyle };

/** A click on a word in the popup's Hebrew text. */
export interface WordClick<I extends MapItem = MapItem> {
  /** The word exactly as displayed, points and all. */
  text: string;
  /** Its position among the square's words. */
  index: number;
  /** The square's Hebrew, the text `index` counts in. */
  hebrew: string;
  item: I;
  /** The span that was clicked, for anchoring a popover. */
  element: HTMLElement;
  /** Focuses the word as the popup is drawn now; drawing it again replaces `element`. */
  refocus(): void;
}

/** A fragment holding just a text node, for text no overlay has marked up. */
function textFragment(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.appendChild(document.createTextNode(text));
  return fragment;
}

function infoLine(line: HTMLElement | string): HTMLElement {
  if (typeof line !== 'string') return line;
  const div = document.createElement('div');
  div.textContent = line;
  return div;
}

let wordClickHandler: ((click: WordClick) => void) | null = null;

/**
 * Listen for clicks on words in the popup.
 *
 * The popup reports which word was clicked and leaves the meaning of that to
 * the caller, so that the Hebrew stays clickable whatever overlay is active.
 */
export function setWordClickHandler<I extends MapItem>(
  handler: ((click: WordClick<I>) => void) | null,
): void {
  // Only this text's squares are ever drawn, so every click is on an I.
  wordClickHandler = handler as ((click: WordClick) => void) | null;
}

/**
 * The words are one tab stop, reached at a word's first piece when a mark splits it; ← and → walk
 * them in reading order. `focused` names the word to keep focus on, drawn again.
 */
function makeWordsFocusable(container: HTMLElement, focused: string | undefined): void {
  const firsts = new Map<string, HTMLElement>();
  for (const span of container.querySelectorAll<HTMLElement>('.popup-word')) {
    const index = span.dataset.wordIndex!;
    if (firsts.has(index)) continue;
    firsts.set(index, span);
    actAsButton(span, firsts.size === 1 ? 0 : -1);
  }
  const words = [...firsts.values()];
  const refocus = focused === undefined ? undefined : firsts.get(focused);
  if (refocus) {
    words[0].tabIndex = -1;
    refocus.tabIndex = 0;
    refocus.focus();
  }
  const rtl = getComputedStyle(container).direction === 'rtl';
  container.onkeydown = (e) => {
    const at = words.indexOf(e.target as HTMLElement);
    if (at === -1 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    // The map's arrows would step to the next verse.
    e.preventDefault();
    e.stopPropagation();
    const next = words[at + ((e.key === 'ArrowLeft') === rtl ? 1 : -1)];
    if (!next) return;
    words[at].tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  };
}

/** One listener on the container, so drawing the popup again cannot pile them up. */
function attachWordClicks(
  container: HTMLElement,
  text: string,
  item: MapItem,
  heard: (click: WordClick) => void,
): void {
  const words = textWords(text);

  container.onclick = (event) => {
    const span = (event.target as HTMLElement)?.closest?.('.popup-word');
    if (!(span instanceof HTMLElement)) return;
    // A mouse click focuses the word too; let go, so the arrows stay the map's.
    if (event.detail > 0) span.blur();

    const index = Number(span.dataset.wordIndex);
    const word = words[index];
    if (!word) return;

    heard({
      text: word.word,
      index,
      hebrew: text,
      item,
      element: span,
      refocus: () =>
        container.querySelector<HTMLElement>(`.popup-word[data-word-index="${index}"]`)?.focus(),
    });
  };
}

export interface SidebarElements {
  sidebar: HTMLElement | null;
  ref: Element | null;
  refDetail: Element | null;
  overlayInfo: Element | null;
  hebrew: Element | null;
  /** Where the popup says a language's text is loading or failed, in that text's place. */
  hebrewNotice: Element | null;
  englishNotice: Element | null;
  english: Element | null;
  /** Where the square the pinned one is compared with is drawn. */
  compared: Element | null;
  link: HTMLAnchorElement | null;
  closeBtn: Element | null;
}

export function getSidebarElements(): SidebarElements {
  const sidebar = document.getElementById('popup');

  return {
    sidebar,
    ref: sidebar?.querySelector('.ref-text') ?? null,
    refDetail: sidebar?.querySelector('.ref-detail') ?? null,
    overlayInfo: sidebar?.querySelector('.overlay-info') ?? null,
    hebrew: sidebar?.querySelector('.popup-hebrew') ?? null,
    hebrewNotice: sidebar?.querySelector(`.popup-notice[data-language="${HEBREW}"]`) ?? null,
    englishNotice: sidebar?.querySelector(`.popup-notice[data-language="${ENGLISH}"]`) ?? null,
    english: sidebar?.querySelector('.popup-english') ?? null,
    compared: sidebar?.querySelector('.popup-compared') ?? null,
    link: (sidebar?.querySelector('.sefaria-link') as HTMLAnchorElement) ?? null,
    closeBtn: sidebar?.querySelector('.close-btn') ?? null,
  };
}

/** Fractions of the map: left of `across` and below `down`. */
const GOES_UP = { across: 0.5, down: 0.5 };
/** Wider, so a pointer near the middle does not flip the popup back and forth. */
const STAYS_UP = { across: 0.6, down: 0.4 };

/**
 * Whether the popup sits at the top-left, clear of a pointer `at` in the bottom-left of the map.
 * Its own size plays no part: that changes with each verse, and the popup would jump with it.
 */
export function popupAtTop(at: ScreenPoint, map: Viewport, up: boolean): boolean {
  const { across, down } = up ? STAYS_UP : GOES_UP;
  return at.x < map.width * across && at.y > map.height * down;
}

export function placePopup(elements: SidebarElements, at: ScreenPoint, map: Viewport): void {
  const popup = elements.sidebar;
  popup?.classList.toggle('top', popupAtTop(at, map, popup.classList.contains('top')));
}

/** What a square's popup says, from its text. The Hebrew and English are empty while its file is not in, or does not hold it. */
export interface PopupText {
  ref: string;
  /** Drawn under the heading. */
  refDetail?: Node;
  hebrew: string;
  english: string;
  link: string;
  /** Stretches of the Hebrew that link elsewhere, opened in a new window. */
  hebrewLinks?: readonly TextLink[];
  /** Links shown as labels at points in the Hebrew, outside its words. */
  hebrewReferences?: readonly TextReference[];
  /** Stretches of the English that link elsewhere, opened in a new window. */
  englishLinks?: readonly TextLink[];
  /** Stretches of the English in bold, italic or small caps. */
  englishStyles?: readonly TextStyle[];
  /** The stretches of the English that search reads, and so marks; all of it when absent. */
  englishSearched?: readonly TextRange[];
}

/** What the popup shows beside the square's text, and whether the square is pinned. */
export interface PopupView<I extends MapItem> {
  /**
   * The languages whose text is not in, each with the notice shown in its place. Languages
   * in one file share its notice, shown in the first one's place.
   */
  waiting?: Partial<Record<TextLanguage, Node | null>>;
  /** Whether search has its data, so a clicked word has a search to join. */
  wordsClickable: boolean;
  overlay: ToolOnMap<I> | null;
  search: ToolOnMap<I> | null;
  pinned: boolean;
  actions?: PopupActions<unknown>;
  comparison?: PopupComparison<I> | null;
}

/** The square the pinned one is compared with, shown under it. */
export interface PopupComparison<I extends MapItem> {
  item: I;
  /** Held by a click: the popup then offers to go there, or to let go. */
  held: boolean;
  travel(): void;
  release(): void;
}

function button(label: string, click: () => void, className = ''): HTMLButtonElement {
  const made = document.createElement('button');
  made.type = 'button';
  made.className = className;
  made.textContent = label;
  made.addEventListener('click', click);
  return made;
}

/** The compared square's heading and Hebrew, and under a held one what to do next. */
function comparedBlock<I extends MapItem>(
  comparison: PopupComparison<I>,
  text: PopupText,
  hebrew: DocumentFragment | null,
): HTMLElement[] {
  const heading = document.createElement('div');
  heading.className = 'compared-ref';
  heading.append(text.ref);
  const words = document.createElement('div');
  words.className = 'compared-hebrew';
  words.append(hebrew ?? text.hebrew);
  if (!comparison.held) return [heading, words];
  const actions = document.createElement('div');
  actions.className = 'compared-actions';
  actions.append(
    button(`Go to ${text.ref}`, comparison.travel),
    button('Stop comparing', comparison.release, 'compared-stop'),
  );
  return [heading, words, actions];
}

/** Draw `item`'s popup, or hide it for null; `say` is the text's popupText. */
export function updateSidebar<I extends MapItem>(
  elements: SidebarElements,
  item: I | null,
  say: (item: I) => PopupText,
  view: PopupView<I>,
): void {
  const {
    sidebar,
    ref,
    refDetail,
    overlayInfo,
    hebrew,
    hebrewNotice,
    english,
    englishNotice,
    link,
  } = elements;
  const { waiting = {}, search, pinned: isPinned } = view;
  // Words are clickable only while something listens for them.
  const heard = view.wordsClickable ? wordClickHandler : null;
  const currentOverlay = view.overlay?.tool ?? null;
  const overlaySettings = view.overlay?.settings;
  const overlayData = view.overlay?.data;

  if (!sidebar) return;

  if (!item) {
    sidebar.classList.remove('visible');
    sidebar.classList.remove('pinned');
    return;
  }

  const text = say(item);
  const comparison = view.comparison ?? null;
  const other = comparison && say(comparison.item);
  const pair =
    comparison && text.hebrew && other?.hebrew
      ? currentOverlay?.compareTexts?.(
          item,
          comparison.item,
          [text.hebrew, other.hebrew],
          overlaySettings,
          overlayData,
        )
      : undefined;
  sidebar.classList.toggle('comparing', !!comparison);
  elements.compared?.replaceChildren(
    ...(comparison && other ? comparedBlock(comparison, other, pair?.[1] ?? null) : []),
  );

  if (ref) {
    ref.textContent = text.ref;
  }
  refDetail?.replaceChildren(...(text.refDetail ? [text.refDetail] : []));
  if (overlayInfo) {
    const lines = [
      currentOverlay?.renderSidebarInfo?.(
        item,
        isPinned,
        overlaySettings,
        overlayData,
        view.actions,
      ) ?? currentOverlay?.getHoverInfo?.(item, overlaySettings, overlayData),
      search?.tool.getHoverInfo?.(item, search.settings, search.data),
    ].filter((line): line is HTMLElement | string => !!line);
    overlayInfo.replaceChildren(...lines.map(infoLine));
  }

  // Both tools mark the text; where they mark the same letters, the search's mark is kept.
  const marked = (
    words: string,
    language: TextLanguage,
    searched?: readonly TextRange[],
  ): DocumentFragment | null => {
    const overlayMarks =
      pair && language === HEBREW
        ? pair[0]
        : currentOverlay?.highlightItemText?.(item, words, language, overlaySettings, overlayData);
    const searchMarks = search?.tool.highlightItemText?.(
      item,
      words,
      language,
      search.settings,
      search.data,
      searched,
    );
    if (overlayMarks && searchMarks) return combineMarks(words, overlayMarks, searchMarks);
    return searchMarks ?? overlayMarks ?? null;
  };
  if (hebrew) {
    const container = hebrew as HTMLElement;
    container.onclick = null;
    container.onkeydown = null;
    const focusedWord =
      container.dataset.itemId === item.id && container.contains(document.activeElement)
        ? (document.activeElement as HTMLElement).dataset.wordIndex
        : undefined;
    container.dataset.itemId = item.id;
    if (!text.hebrew) {
      container.replaceChildren();
    } else {
      const fragment = linkStretches(
        marked(text.hebrew, HEBREW) ?? textFragment(text.hebrew),
        text.hebrew,
        text.hebrewLinks ?? [],
      );
      if (heard) {
        // Whatever the overlay produced, words are wrapped afterwards, so a click
        // finds a word whether or not anything is highlighting the text.
        container.replaceChildren(wrapWordsInFragment(fragment, text.hebrew));
        attachWordClicks(container, text.hebrew, item, heard);
        makeWordsFocusable(container, focusedWord);
      } else {
        container.replaceChildren(fragment);
      }
      insertReferences(container, text.hebrewReferences ?? []);
    }
  }
  if (english) {
    english.replaceChildren();
    if (text.english) {
      const styled = styleStretches(
        marked(text.english, ENGLISH, text.englishSearched) ?? textFragment(text.english),
        text.english,
        text.englishStyles ?? [],
      );
      english.append(linkStretches(styled, text.english, text.englishLinks ?? []));
    }
  }
  for (const [language, row, notice] of [
    [HEBREW, hebrew, hebrewNotice],
    [ENGLISH, english, englishNotice],
  ] as const) {
    if (row) (row as HTMLElement).hidden = language in waiting;
    const shown = waiting[language];
    notice?.replaceChildren(...(shown ? [shown] : []));
  }
  if (link) link.href = text.link;

  sidebar.classList.add('visible');
  if (isPinned) {
    sidebar.classList.add('pinned');
  } else {
    sidebar.classList.remove('pinned');
  }
}
