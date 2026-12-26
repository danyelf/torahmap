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
import { closePopover, openPopover, POPOVER_CHOICE, type PopoverOptions } from '../popover.ts';

export interface WordMenuOptions extends PopoverOptions {
  word: string;
  /** What the verse supports: usually one, sometimes a few, sometimes none. */
  meanings: Meaning[];
  paletteFull: boolean;
  /** A reading of the word, or null for the written form itself. */
  onChoose: (meaning: Meaning | null) => void;
}

function choice(label: HTMLElement, onPick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = POPOVER_CHOICE;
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
    closePopover();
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
  const menu = document.createElement('div');
  menu.className = 'word-menu';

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
          closePopover();
        }),
      );
    }

    menu.appendChild(exactChoice(options));
  }

  openPopover(menu, options);
}
