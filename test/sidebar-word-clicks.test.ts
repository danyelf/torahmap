// Clicking a word in the verse popup.
//
// The sidebar turns the Hebrew into clickable words and reports which one was
// hit. It does not decide what the click means - that belongs to whatever is
// listening.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getSidebarElements, setWordClickHandler } from '../packages/shell/src/sidebar.ts';
import { showVerse } from '../apps/tanakh/test/helpers/tanakhPopup.ts';
import { createVerse, testOverlay } from '../apps/tanakh/test/helpers/fixtures.ts';
import type { VerseTexts } from '@torahmap/tanakh/verseTexts.ts';

const texts: VerseTexts = {
  Genesis: { 1: { 2: { he: 'וְר֣וּחַ אֱלֹהִ֔ים מְרַחֶ֖פֶת', en: 'a wind from God sweeping' } } },
};

function mountPopup(): void {
  document.body.innerHTML = `
    <div id="popup">
      <div class="popup-ref"><span class="ref-text"></span><button class="close-btn"></button></div>
      <div class="overlay-info"></div>
      <div class="popup-hebrew"></div>
      <div class="popup-notice" data-language="he"></div>
      <div class="popup-notice" data-language="en"></div>
      <div class="popup-english"></div>
      <a class="sefaria-link">View on Sefaria</a>
    </div>`;
}

beforeEach(() => {
  mountPopup();
  setWordClickHandler(() => {});
});

afterEach(() => setWordClickHandler(null));

describe('words in the popup', () => {
  it('renders one clickable span per word', () => {
    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    const spans = [...document.querySelectorAll('.popup-hebrew .popup-word')];
    expect(spans.map((s) => s.textContent)).toEqual(['וְר֣וּחַ', 'אֱלֹהִ֔ים', 'מְרַחֶ֖פֶת']);
  });

  it('leaves the words plain and unclickable while search has no data', () => {
    const handler = vi.fn();
    setWordClickHandler(handler);
    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: false,
    });

    expect(document.querySelectorAll('.popup-hebrew .popup-word')).toHaveLength(0);
    document.querySelector<HTMLElement>('.popup-hebrew')!.click();
    expect(handler).not.toHaveBeenCalled();
  });

  it('reports the word that was clicked, and its verse', () => {
    const handler = vi.fn();
    setWordClickHandler(handler);

    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    document.querySelector<HTMLElement>('[data-word-index="0"]')!.click();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toMatchObject({
      text: 'וְר֣וּחַ',
      index: 0,
      item: { book: 'Genesis', chapter: 1, verse: 2 },
    });
  });

  it('hands over the text the word was counted in', () => {
    const handler = vi.fn();
    setWordClickHandler(handler);

    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    document.querySelector<HTMLElement>('[data-word-index="2"]')!.click();

    expect(handler.mock.calls[0][0]).toMatchObject({
      index: 2,
      hebrew: texts.Genesis[1][2].he,
    });
  });

  it('leaves the English alone', () => {
    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    expect(document.querySelectorAll('.popup-english .popup-word')).toHaveLength(0);
  });

  it('leaves the words plain while nothing listens', () => {
    setWordClickHandler(null);
    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    expect(document.querySelectorAll('.popup-hebrew .popup-word')).toHaveLength(0);
  });

  it('reports the whole word when a click lands inside an overlay mark', () => {
    // Search wraps a match in <mark>, and trop marks a single accent - either
    // way the mark can land inside a word rather than around the whole thing,
    // same as the interrupted-word case in textWords-dom.test.ts. The word
    // index is shared across the pieces precisely so a click on either half
    // still resolves to the whole word: that's the case this test covers.
    const handler = vi.fn();
    setWordClickHandler(handler);

    const mockOverlay = testOverlay({
      id: 'test-overlay',
      name: 'Test overlay',
      highlightItemText: vi.fn((_verse: unknown, text: string, language: 'he' | 'en') => {
        const fragment = document.createDocumentFragment();
        if (language !== 'he') {
          fragment.appendChild(document.createTextNode(text));
          return fragment;
        }
        // Mark the first three characters of the first word - interior to
        // the word, not at a word boundary - leaving the rest of the text
        // untouched so it still matches the source exactly.
        const mark = document.createElement('mark');
        mark.textContent = text.slice(0, 3);
        fragment.appendChild(mark);
        fragment.appendChild(document.createTextNode(text.slice(3)));
        return fragment;
      }),
    });

    const elements = getSidebarElements();
    showVerse(elements, createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: { tool: mockOverlay, settings: undefined, data: undefined },
      search: null,
      pinned: true,
      wordsClickable: true,
    });

    const hebrew = document.querySelector('.popup-hebrew')!;
    expect(hebrew.querySelector('mark')).not.toBeNull();

    // Word 0 should be split into (at least) two spans sharing one index.
    const word0Spans = [...hebrew.querySelectorAll('[data-word-index="0"]')];
    expect(word0Spans.length).toBeGreaterThanOrEqual(2);

    const insideMark = hebrew.querySelector<HTMLElement>('mark .popup-word')!;
    expect(insideMark).not.toBeNull();
    insideMark.click();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toMatchObject({
      text: 'וְר֣וּחַ',
      index: 0,
      item: { book: 'Genesis', chapter: 1, verse: 2 },
    });
  });
});

describe('words in the popup from the keyboard', () => {
  function show(): HTMLElement[] {
    // As the stylesheet sets it.
    const hebrew = document.querySelector<HTMLElement>('.popup-hebrew')!;
    hebrew.style.direction = 'rtl';
    showVerse(getSidebarElements(), createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), {
      verseTexts: texts,
      overlay: null,
      search: null,
      pinned: true,
      wordsClickable: true,
    });
    return [...hebrew.querySelectorAll<HTMLElement>('.popup-word')];
  }
  const press = (key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event;
  };

  it('are one stop in the tab order, at the first word', () => {
    expect(show().map((word) => word.tabIndex)).toEqual([0, -1, -1]);
  });

  it('walk in reading order with the arrows, and leave the map its own', () => {
    const words = show();
    words[0].focus();
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    press('ArrowLeft');
    press('ArrowLeft');
    expect(document.activeElement).toBe(words[2]);
    press('ArrowRight');
    window.removeEventListener('keydown', heard);
    expect(document.activeElement).toBe(words[1]);
    expect(heard).not.toHaveBeenCalled();
  });

  it('click the focused word on Enter', () => {
    const handler = vi.fn();
    setWordClickHandler(handler);
    const words = show();
    words[1].focus();
    press('Enter');
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
  });

  it('keep focus on the word when the popup is drawn again', () => {
    const words = show();
    words[0].focus();
    press('ArrowLeft');
    const again = show();
    expect(document.activeElement).toBe(again[1]);
  });

  it('let go of focus when clicked with the mouse, leaving the arrows to the map', () => {
    const words = show();
    words[1].focus();
    words[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(document.activeElement).not.toBe(words[1]);
  });
});
