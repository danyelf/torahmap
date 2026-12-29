// A list in the panel of the places the focused square is joined to, each a button that goes there.

import { append } from '../text/append.ts';
import { rowFor } from '../controls/keys.ts';
import './placeList.css';

/** A row: the square it goes to, its name, and a line of its text. */
export interface PlaceRow {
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
  places: readonly PlaceRow[],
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
    append(quote, place.quote);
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
