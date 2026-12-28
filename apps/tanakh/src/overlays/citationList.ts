// The panel's list of where a verse is cited, or of what is cited there.

import './citationList.css';

export interface CitationRow {
  place: string;
  /** Goes to the place, where the map has it. */
  travel?: () => void;
  links: HTMLAnchorElement[];
}

export function citationList(heading: string, rows: readonly CitationRow[]): HTMLElement {
  const list = document.createElement('div');
  list.className = 'citation-list';
  const title = document.createElement('p');
  title.textContent = heading;
  const scroller = document.createElement('div');
  scroller.className = 'citation-rows';
  list.append(title, scroller);
  for (const { place, travel, links } of rows) {
    const row = document.createElement('div');
    row.className = 'citation-row';
    const at = document.createElement(travel ? 'button' : 'span');
    at.className = 'citation-place';
    at.textContent = place;
    if (travel) {
      (at as HTMLButtonElement).type = 'button';
      at.addEventListener('click', travel);
    }
    row.append(at, ...links);
    scroller.append(row);
  }
  return list;
}
