// The panel that opens when a reader clicks a word.
//
// Clicking a word never searches by itself, so a stray click on a verse
// cannot change the reader's search. The panel is where adding the word
// becomes deliberate, by one of its meanings or as written, and it doubles as
// the confirmation that we found the word the reader meant, since Hebrew words
// run together and a misfire should be visible before it costs anything.

import './wordMenu.css';
import type { Meaning } from './dictionary.ts';
import { MAX_TERMS } from '@torahmap/search';

export interface WordMenuOptions {
  word: string;
  /** What the verse supports: usually one, sometimes a few, sometimes none. */
  meanings: Meaning[];
  anchor: HTMLElement;
  /** Focuses the anchor as drawn now, for choosing can draw it again; focuses `anchor` when absent. */
  refocus?: () => void;
  paletteFull: boolean;
  /** A reading of the word, or null for the written form itself. */
  onChoose: (meaning: Meaning | null) => void;
  /** Called once, however the menu closes. */
  onClose: () => void;
}

/** Between the menu and its word. */
const GAP = 6;
/** Between the menu and the edge of the screen. */
const MARGIN = 8;

let open: HTMLElement | null = null;
let dismiss: ((event: MouseEvent | KeyboardEvent) => void) | null = null;
let goStale: (() => void) | null = null;
let onClose: (() => void) | null = null;
/** Where focus goes back to, when the menu was opened from the keyboard. */
let returnTo: (() => void) | null = null;

export function closeWordMenu(): void {
  open?.remove();
  open = null;
  if (dismiss) {
    document.removeEventListener('mousedown', dismiss as EventListener);
    document.removeEventListener('keydown', dismiss as EventListener);
    dismiss = null;
  }
  if (goStale) {
    window.removeEventListener('popstate', goStale);
    window.removeEventListener('resize', goStale);
    goStale = null;
  }
  const closed = onClose;
  onClose = null;
  closed?.();
  if (returnTo && document.activeElement === document.body) returnTo();
  returnTo = null;
}

function choice(label: HTMLElement, onPick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'word-menu-choice';
  button.appendChild(label);
  button.addEventListener('click', onPick);
  return button;
}

/**
 * Search this written form and no other, with the dictionary left out of it.
 *
 * Every panel offers this, because it is what a reader does when the reading we
 * named is not the word they meant. The word is shown exactly as the verse
 * writes it, points and all, since that is what is being searched for.
 */
function exactChoice(options: WordMenuOptions): HTMLButtonElement {
  const label = document.createElement('span');
  label.textContent = `Search ${options.word} exactly`;
  return choice(label, () => {
    options.onChoose(null);
    closeWordMenu();
  });
}

function meaningLabel(meaning: Meaning): HTMLElement {
  // The dictionary form, the gloss and the verse count are three separate
  // spans, and the wrapper holding them is a flex container of its own, so that
  // the gloss can take the slack between the form and the count. Putting all
  // three in one span would let the count drift away from the right edge and
  // stop the readings from lining up down the panel.
  const label = document.createElement('span');
  label.className = 'word-menu-label';

  const form = document.createElement('span');
  form.className = 'word-menu-form';
  form.textContent = meaning.form;

  const gloss = document.createElement('span');
  gloss.className = 'word-menu-gloss';
  gloss.textContent = meaning.gloss;

  const count = document.createElement('span');
  count.className = 'word-menu-count';
  const verseSuffix = meaning.verseCount === 1 ? 'verse' : 'verses';
  count.textContent = `${meaning.verseCount} ${verseSuffix}`;

  label.append(form, gloss, count);
  return label;
}

export function openWordMenu(options: WordMenuOptions): void {
  closeWordMenu();
  onClose = options.onClose;

  const menu = document.createElement('div');
  menu.className = 'word-menu';
  menu.setAttribute('role', 'dialog');

  // What the panel is, said once and always. It names the thing the reader has
  // opened rather than reporting on their situation, so nothing it says depends
  // on what the verse turned out to hold.
  const title = document.createElement('div');
  title.className = 'word-menu-title';
  title.textContent = 'Word Search';
  menu.appendChild(title);

  if (options.paletteFull) {
    // Say so rather than offering a button that would decline.
    const note = document.createElement('div');
    note.className = 'word-menu-note';
    note.textContent = `All ${MAX_TERMS} words are already on the map. Remove one to add another.`;
    menu.appendChild(note);
  } else {
    if (options.meanings.length === 0) {
      const note = document.createElement('div');
      note.className = 'word-menu-note';
      note.textContent = 'Not found as a dictionary word.';
      menu.appendChild(note);
    } else if (options.meanings.length > 1) {
      // Not a list of words that happen to share a spelling: the verse really
      // does contain both, as Genesis 8:20 contains the burnt-offering and the
      // verb. That is the word's own ambiguity, so it is offered without a
      // default rather than resolved on the reader's behalf.
      const note = document.createElement('div');
      note.className = 'word-menu-note';
      note.textContent = 'This verse carries more than one of these.';
      menu.appendChild(note);
    }

    for (const meaning of options.meanings) {
      menu.appendChild(
        choice(meaningLabel(meaning), () => {
          options.onChoose(meaning);
          closeWordMenu();
        }),
      );
    }

    menu.appendChild(exactChoice(options));
  }

  // Never over the word it is about.
  const box = options.anchor.getBoundingClientRect();
  const roomBelow = window.innerHeight - MARGIN - (box.bottom + GAP);
  const roomAbove = box.top - GAP - MARGIN;
  document.body.appendChild(menu);
  open = menu;
  if (document.activeElement === options.anchor) {
    const { anchor } = options;
    returnTo = options.refocus ?? (() => anchor.focus());
    menu.querySelector<HTMLElement>('.word-menu-choice:not(:disabled)')?.focus();
  }
  const { width, height } = menu.getBoundingClientRect();
  const goesBelow = height <= roomBelow || (height > roomAbove && roomBelow >= roomAbove);
  const room = goesBelow ? roomBelow : roomAbove;
  menu.style.maxHeight = `${room}px`;
  menu.style.top = `${goesBelow ? box.bottom + GAP : box.top - GAP - Math.min(height, room)}px`;
  menu.style.left = `${Math.max(MARGIN, Math.min(box.left, window.innerWidth - MARGIN - width))}px`;

  // A menu that cannot be dismissed is worse than no menu: the reader who did
  // not mean to click has to be able to get back to exactly where they were.
  dismiss = (event) => {
    const inMenu = menu.contains(event.target as Node);
    if (event instanceof MouseEvent) {
      if (!inMenu) closeWordMenu();
      return;
    }
    // The map's ← / → would put another verse under the menu.
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (inMenu) event.stopPropagation();
      return;
    }
    // Tab closes it: last in the page, the menu has nowhere to Tab on to.
    if (event.key === 'Tab') {
      if (!inMenu) return;
      event.preventDefault();
    } else if (event.key !== 'Escape') return;
    // The map's Escape would unpin the verse too.
    event.stopPropagation();
    closeWordMenu();
  };
  document.addEventListener('mousedown', dismiss as EventListener);
  document.addEventListener('keydown', dismiss as EventListener);

  // The panel names one word of one verse and sits at pixel coordinates taken
  // when it opened. Going Back can put a different verse in the popup, and a
  // resize moves the word out from under it; in both cases what is left
  // describes something that is no longer on screen, and choosing from it still
  // adds a term. So it goes away instead.
  goStale = () => closeWordMenu();
  window.addEventListener('popstate', goStale);
  window.addEventListener('resize', goStale);
}
