// A list in the panel of the places the focused square is joined to, each a button that goes there.

import { rowFor } from '../controls/keys.ts';
import './placeList.css';

const drawnFor = new WeakMap<Element, readonly unknown[]>();

/**
 * Whether `container` needs drawing for `parts`: not when it was last drawn for the same parts and
 * still holds that drawing. When it does, remembers the parts. Every overlay that draws a focus
 * asks here, so one overlay's drawing is never taken for another's.
 */
export function needsDrawing(container: Element, parts: readonly unknown[]): boolean {
  const before = drawnFor.get(container);
  const same = before?.length === parts.length && before.every((part, i) => part === parts[i]);
  if (container.firstChild && same) return false;
  drawnFor.set(container, parts);
  return true;
}

/** A row: the square it goes to, its name, and a line of its text. */
export interface Place {
  id: string;
  ref: string;
  quote: string | Node;
}

/** The rows of the place lists in `container`. */
export const placeRows = (container: HTMLElement) =>
  container.querySelectorAll<HTMLButtonElement>('.place-rows button');

/** A heading over a row for each place; the arrow keys move between rows. */
export function placeList(
  heading: string,
  places: readonly Place[],
  click: (id: string, row: HTMLButtonElement) => void,
): HTMLElement {
  const note = document.createElement('div');
  note.className = 'place-list';
  const title = document.createElement('p');
  title.textContent = heading;
  const list = document.createElement('div');
  list.className = 'place-rows';
  for (const place of places) {
    const row = document.createElement('button');
    row.type = 'button';
    row.dataset.place = place.id;
    const ref = document.createElement('span');
    ref.className = 'place-ref';
    ref.textContent = place.ref;
    const quote = document.createElement('span');
    quote.className = 'place-quote';
    quote.dir = 'auto';
    quote.append(place.quote);
    row.append(ref, quote);
    row.addEventListener('click', () => click(place.id, row));
    list.appendChild(row);
  }
  list.addEventListener('keydown', (e) => {
    const next = rowFor(e.key, e.target as Element);
    if (!(next instanceof HTMLElement)) return;
    e.preventDefault();
    next.focus();
  });
  note.append(title, list);
  return note;
}
