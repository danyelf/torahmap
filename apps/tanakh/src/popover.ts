// A small menu opened from something in the verse popup, one at a time: the search menu of a Hebrew
// word, and the choice of pages for a day of the Liturgy overlay.

import './popover.css';

/** The class of each thing to choose in a popover. */
export const POPOVER_CHOICE = 'popover-choice';

export interface PopoverOptions {
  anchor: HTMLElement;
  /** Focuses the anchor as drawn now, for choosing can draw it again; focuses `anchor` when absent. */
  refocus?: () => void;
  /** Called once, however the popover closes. */
  onClose: () => void;
}

/** Between the popover and its anchor. */
const GAP = 6;
/** Between the popover and the edge of the screen. */
const MARGIN = 8;

let open: HTMLElement | null = null;
let dismiss: ((event: MouseEvent | KeyboardEvent) => void) | null = null;
let goStale: (() => void) | null = null;
let onClose: (() => void) | null = null;
/** Where focus goes back to, when the popover was opened from the keyboard. */
let returnTo: (() => void) | null = null;

export function closePopover(): void {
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

/** Opens `menu`, already filled, by its anchor. */
export function openPopover(menu: HTMLElement, options: PopoverOptions): void {
  closePopover();
  onClose = options.onClose;
  menu.classList.add('popover');
  menu.setAttribute('role', 'dialog');

  // Never over its anchor.
  const box = options.anchor.getBoundingClientRect();
  const roomBelow = window.innerHeight - MARGIN - (box.bottom + GAP);
  const roomAbove = box.top - GAP - MARGIN;
  document.body.appendChild(menu);
  open = menu;
  if (document.activeElement === options.anchor) {
    const { anchor } = options;
    returnTo = options.refocus ?? (() => anchor.focus());
    menu.querySelector<HTMLElement>(`.${POPOVER_CHOICE}:not(:disabled)`)?.focus();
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
      if (!inMenu) closePopover();
      return;
    }
    // The map's ← / → would put another verse under the menu.
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (inMenu) event.stopPropagation();
      else closePopover();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!inMenu) return;
      event.preventDefault();
      event.stopPropagation();
      const choices = [...menu.querySelectorAll<HTMLElement>(`.${POPOVER_CHOICE}`)];
      const at = choices.indexOf(event.target as HTMLElement);
      choices[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
      return;
    }
    // Tab closes it: last in the page, the menu has nowhere to Tab on to.
    if (event.key === 'Tab') {
      if (!inMenu) return;
      event.preventDefault();
    } else if (event.key !== 'Escape') return;
    // The map's Escape would unpin the verse too.
    event.stopPropagation();
    closePopover();
  };
  document.addEventListener('mousedown', dismiss as EventListener);
  document.addEventListener('keydown', dismiss as EventListener);

  // The menu is about one verse and sits at pixel coordinates taken when it
  // opened. Going Back can put a different verse in the popup, and a resize
  // moves the anchor out from under it; in both cases what is left describes
  // something that is no longer on screen, and can still be chosen from. So it
  // goes away instead.
  goStale = () => closePopover();
  window.addEventListener('popstate', goStale);
  window.addEventListener('resize', goStale);
}
