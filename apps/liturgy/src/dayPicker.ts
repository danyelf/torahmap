// The map's title as a button that lists the five days.

import { append } from '@torahmap/kit/text/append.ts';
import { dayLink } from './dayLink.ts';
import { DAYS, dayName, type DaySlug } from './days.ts';
import './liturgy.css';

/** Fills `title` with the button and its list; `current` is the day shown. */
export function fillDayPicker(title: HTMLElement, current: DaySlug, squareKey: string): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'day-button';
  button.textContent = `${dayName(current)} ▾`;
  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', 'false');

  const list = document.createElement('ul');
  list.className = 'day-list';
  list.hidden = true;
  for (const { slug, name, he } of DAYS) {
    const link = document.createElement('a');
    link.className = 'menu-item';
    const hebrew = document.createElement('span');
    hebrew.className = 'day-he';
    hebrew.lang = 'he';
    hebrew.textContent = he;
    append(link, name, ' ', hebrew);
    link.dataset.day = slug;
    if (slug === current) link.setAttribute('aria-current', 'true');
    const item = document.createElement('li');
    item.append(link);
    list.append(item);
  }

  // The address changes as the reader searches, so each link is built as the list opens.
  const aim = () => {
    for (const link of list.querySelectorAll('a')) {
      link.href = dayLink(location.search, link.dataset.day as DaySlug, squareKey);
    }
  };
  const setOpen = (open: boolean) => {
    if (open) aim();
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(list.hidden === true));
  document.addEventListener('pointerdown', (event) => {
    if (!title.contains(event.target as Node)) setOpen(false);
  });
  title.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    event.stopPropagation();
    setOpen(false);
    button.focus();
  });
  title.append(button, list);
}
