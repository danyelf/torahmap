// The panel that opens when a word is clicked.
//
// It names the word the reader clicked before anything happens, because a
// search replaces whatever overlay is showing and a click is too ordinary a
// gesture to do that on its own.
//
// Every panel offers two kinds of search: the reading or readings the verse
// supports, and the written form itself.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { closePopover } from '../../src/popover.ts';
import { openWordMenu, type WordMenuOptions } from '../../src/search/wordMenu';
import type { Meaning } from '../../src/search/dictionary.ts';
import { MAX_TERMS } from '@torahmap/search';

const leaf: Meaning = {
  keys: ['<LH=/@heb'],
  form: 'עָלֶה',
  gloss: 'leafage',
  pos: 'subs',
  language: 'heb',
  verseCount: 13,
};

const ascend: Meaning = {
  keys: ['<LH[@heb'],
  form: 'עלה',
  gloss: 'ascend',
  pos: 'verb',
  language: 'heb',
  verseCount: 818,
};

const rare: Meaning = {
  keys: ['@UNIQUE@heb'],
  form: 'נָדִיר',
  gloss: 'rare word',
  pos: 'adj',
  language: 'heb',
  verseCount: 1,
};

function anchor(): HTMLElement {
  const span = document.createElement('span');
  document.body.appendChild(span);
  return span;
}

/** A panel with nothing unusual about it, so each test states only its point. */
function open(overrides: Partial<WordMenuOptions> = {}): void {
  openWordMenu({
    word: 'עלה',
    meanings: [leaf],
    anchor: anchor(),
    paletteFull: false,
    onChoose: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  });
}

const choices = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.popover-choice')];
const menuText = (): string => document.querySelector('.word-menu')!.textContent ?? '';

beforeEach(() => {
  document.body.innerHTML = '';
  closePopover();
});

describe('what the panel is', () => {
  // The header does not depend on anything, because it is not telling the
  // reader about their situation - it is naming the thing they have opened.

  it('names itself when the verse settles the word', () => {
    open({ meanings: [leaf] });

    expect(document.querySelector('.word-menu-title')!.textContent).toBe('Word Search');
  });

  it('names itself when the verse carries more than one reading', () => {
    open({ word: 'עלת', meanings: [leaf, ascend] });

    expect(document.querySelector('.word-menu-title')!.textContent).toBe('Word Search');
  });

  it('names itself when the verse settles nothing', () => {
    open({ word: 'אתו', meanings: [] });

    expect(document.querySelector('.word-menu-title')!.textContent).toBe('Word Search');
  });

  it('names itself even when there is nothing left to offer', () => {
    open({ paletteFull: true });

    expect(document.querySelector('.word-menu-title')!.textContent).toBe('Word Search');
  });
});

describe('one reading, settled by the verse', () => {
  it('names the word and offers to search it', () => {
    open({ meanings: [leaf] });

    expect(menuText()).toContain('עָלֶה');
    expect(menuText()).toContain('leafage');
    expect(menuText()).toContain('13');
  });

  it('hands back the meaning that was chosen', () => {
    const onChoose = vi.fn();
    open({ meanings: [leaf], onChoose });

    choices()[0].click();

    expect(onChoose).toHaveBeenCalledWith(leaf);
  });

  it('shows correct singular verse count', () => {
    open({ word: 'נדיר', meanings: [rare] });

    expect(menuText()).toContain('1 verse');
    expect(menuText()).not.toContain('1 verses');
  });
});

describe('more than one reading, all of them in the verse', () => {
  // Genesis 8:20 really does carry both the burnt-offering and the verb. That
  // is the word's own ambiguity, not two unrelated words sharing a spelling,
  // so both are offered and neither is picked for the reader.
  it('offers each reading with no default', () => {
    open({ word: 'עלת', meanings: [leaf, ascend] });

    const meaningChoices = choices().filter((c) => !c.textContent?.includes('exactly'));
    expect(meaningChoices).toHaveLength(2);
    expect(meaningChoices.some((c) => c.textContent?.includes('leafage'))).toBe(true);
    expect(meaningChoices.some((c) => c.textContent?.includes('ascend'))).toBe(true);
  });

  it('says the verse carries more than one', () => {
    open({ word: 'עלת', meanings: [leaf, ascend] });

    expect(menuText()).toContain('This verse carries more than one of these.');
  });

  it('hands back whichever reading was chosen', () => {
    const onChoose = vi.fn();
    open({ word: 'עלת', meanings: [leaf, ascend], onChoose });

    choices()
      .find((c) => c.textContent?.includes('ascend'))!
      .click();

    expect(onChoose).toHaveBeenCalledWith(ascend);
  });
});

describe('nothing the verse can settle', () => {
  it('says so, and offers only the written form', () => {
    open({ word: 'אתו', meanings: [] });

    expect(menuText()).toContain('Not found as a dictionary word.');
    expect(choices()).toHaveLength(1);
    expect(choices()[0].textContent).toContain('אתו');
  });
});

describe('searching the written form', () => {
  // The escape hatch, in every shape of the panel: if the reading we named is
  // not the word the reader meant, the spelling itself always is.
  it('is offered alongside a settled reading', () => {
    open({ meanings: [leaf] });

    expect(choices().some((c) => c.textContent === 'Search עלה exactly')).toBe(true);
  });

  it('is offered alongside several readings', () => {
    open({ word: 'עלת', meanings: [leaf, ascend] });

    expect(choices().some((c) => c.textContent === 'Search עלת exactly')).toBe(true);
  });

  it('is offered when the verse settles nothing', () => {
    open({ word: 'אתו', meanings: [] });

    expect(choices().some((c) => c.textContent === 'Search אתו exactly')).toBe(true);
  });

  it('names the word as the verse writes it, points and all', () => {
    open({ word: 'בְּרֵאשִׁ֖ית', meanings: [] });

    expect(choices()[0].textContent).toBe('Search בְּרֵאשִׁ֖ית exactly');
  });

  it('hands back no meaning, which is what makes the search exact', () => {
    const onChoose = vi.fn();
    open({ meanings: [leaf], onChoose });

    choices()
      .find((c) => c.textContent?.includes('exactly'))!
      .click();

    expect(onChoose).toHaveBeenCalledWith(null);
  });
});

describe('layout', () => {
  it('separates form, gloss and count into distinct flex items', () => {
    open({ meanings: [leaf] });

    const label = choices()[0].querySelector('.word-menu-label')!;

    const children = [...label.children];
    expect(children).toHaveLength(3);
    expect(children[0].className).toContain('word-menu-form');
    expect(children[1].className).toContain('word-menu-gloss');
    expect(children[2].className).toContain('word-menu-count');

    expect(children[0].textContent).toBe('עָלֶה');
    expect(children[1].textContent).toBe('leafage');
    expect(children[2].textContent).toContain('13');
  });
});

describe('when the palette is full', () => {
  it('says so instead of offering a choice that would do nothing', () => {
    open({ paletteFull: true });

    expect(menuText()).toContain(`All ${MAX_TERMS} words are already on the map`);
    expect(choices()).toHaveLength(0);
  });

  it('does not offer the written form either, since it would be refused too', () => {
    open({ paletteFull: true });

    expect(menuText()).not.toContain('exactly');
  });
});

describe('dismissing', () => {
  it('leaves nothing behind and chooses nothing', () => {
    const onChoose = vi.fn();
    open({ onChoose });

    closePopover();

    expect(document.querySelector('.word-menu')).toBeNull();
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('closes when the page navigates, so it cannot describe a verse that has gone', () => {
    open();

    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(document.querySelector('.word-menu')).toBeNull();
  });

  it('closes when the window is resized, since it is positioned in fixed pixels', () => {
    open();

    window.dispatchEvent(new Event('resize'));

    expect(document.querySelector('.word-menu')).toBeNull();
  });

  it('replaces an open menu rather than stacking a second one', () => {
    open({ word: 'עלה' });
    open({ word: 'רוח', meanings: [ascend] });

    expect(document.querySelectorAll('.word-menu')).toHaveLength(1);
  });

  it('says it closed once, however it closes', () => {
    const onClose = vi.fn();
    open({ onClose });

    window.dispatchEvent(new Event('resize'));
    closePopover();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says it closed when another menu replaces it', () => {
    const onClose = vi.fn();
    open({ onClose });
    open();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('placement', () => {
  /** Opens the menu for a word at `wordTop`, the menu `menuHeight` tall, on a screen 600 high. */
  function place(wordTop: number, menuHeight: number): { top: number; bottom: number } {
    vi.stubGlobal('innerHeight', 600);
    const word = anchor();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this === word ? new DOMRect(100, wordTop, 40, 20) : new DOMRect(0, 0, 200, menuHeight);
    });
    open({ anchor: word });
    const menu = document.querySelector<HTMLElement>('.word-menu')!;
    const top = parseFloat(menu.style.top);
    const shown = Math.min(menuHeight, parseFloat(menu.style.maxHeight));
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    return { top, bottom: top + shown };
  }

  it('opens below the word when it fits there', () => {
    expect(place(100, 200).top).toBeGreaterThanOrEqual(120);
  });

  it('opens above the word when it fits only there', () => {
    expect(place(450, 200).bottom).toBeLessThanOrEqual(450);
  });

  it('never covers the word, even when it fits neither way', () => {
    for (const wordTop of [150, 290, 420]) {
      const { top, bottom } = place(wordTop, 500);
      expect(bottom <= wordTop || top >= wordTop + 20).toBe(true);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(bottom).toBeLessThanOrEqual(600);
    }
  });
});

describe('the panel from the keyboard', () => {
  const escape = () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
  };

  it('takes focus when opened on a focused word, and gives it back on Escape', () => {
    const word = anchor();
    word.tabIndex = 0;
    word.focus();
    open({ anchor: word });
    expect(document.activeElement).toBe(choices()[0]);
    escape();
    expect(document.activeElement).toBe(word);
  });

  it('gives focus to the word drawn again in its place once one is chosen', () => {
    const word = anchor();
    word.tabIndex = 0;
    word.focus();
    const redrawn = anchor();
    redrawn.tabIndex = 0;
    open({ anchor: word, refocus: () => redrawn.focus(), onChoose: () => word.remove() });
    choices()[0].click();
    expect(document.activeElement).toBe(redrawn);
  });

  it('keeps ← and → from the map, which would put another verse under it', () => {
    const word = anchor();
    word.tabIndex = 0;
    word.focus();
    open({ anchor: word });
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
    window.removeEventListener('keydown', heard);
    expect(heard).not.toHaveBeenCalled();
    expect(document.querySelector('.word-menu')).not.toBeNull();
  });

  it('closes on the ← or → that takes the map to another verse', () => {
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      open();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      expect(document.querySelector('.word-menu')).toBeNull();
    }
    window.removeEventListener('keydown', heard);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('moves between the choices on ↓ and ↑, which the map does not hear', () => {
    const word = anchor();
    word.tabIndex = 0;
    word.focus();
    open({ anchor: word, meanings: [leaf, ascend] });
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    press('ArrowDown');
    expect(document.activeElement).toBe(choices()[1]);
    press('ArrowUp');
    press('ArrowUp');
    expect(document.activeElement).toBe(choices()[0]);
    window.removeEventListener('keydown', heard);
    expect(heard).not.toHaveBeenCalled();
  });

  it('leaves focus alone when opened by a click elsewhere', () => {
    open();
    expect(document.activeElement).toBe(document.body);
  });

  it('closes alone on Escape, which goes no further', () => {
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    open();
    escape();
    window.removeEventListener('keydown', heard);
    expect(document.querySelector('.word-menu')).toBeNull();
    expect(heard).not.toHaveBeenCalled();
  });
});
