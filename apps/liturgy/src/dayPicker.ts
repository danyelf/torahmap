// The map's title as a button that lists the five days.

import { PAN_KEYS } from '@torahmap/link';
import { LITURGY_PATH } from './page.ts';
import { DAY_KEY, DAYS, dayName, type DaySlug } from './days.ts';
import './liturgy.css';

/** The link's square key. */
export const SQUARE_KEY = 'at';

const CAMERA_KEYS = [SQUARE_KEY, ...Object.keys(PAN_KEYS), 'zoom'];

/** The query that opens `day` with the same search and overlay and a fresh camera. */
export function dayLink(search: string, day: DaySlug): string {
  const params = new URLSearchParams(search);
  for (const key of CAMERA_KEYS) params.delete(key);
  params.set(DAY_KEY, day);
  return `?${params}`;
}

/** Fills `title` with the button and its list; `current` is the day shown. */
export function fillDayPicker(title: HTMLElement, current: DaySlug): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'day-button';
  button.textContent = `${dayName(current)} ▾`;
  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', 'false');

  const list = document.createElement('ul');
  list.className = 'day-list';
  list.hidden = true;
  for (const { slug, name } of DAYS) {
    const link = document.createElement('a');
    link.href = LITURGY_PATH + dayLink(location.search, slug);
    link.textContent = name;
    if (slug === current) link.setAttribute('aria-current', 'true');
    const item = document.createElement('li');
    item.append(link);
    list.append(item);
  }

  let isOpen = false;
  const setOpen = (open: boolean) => {
    isOpen = open;
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(!isOpen));
  document.addEventListener('pointerdown', (event) => {
    if (!title.contains(event.target as Node)) setOpen(false);
  });
  title.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen) return;
    event.stopPropagation();
    setOpen(false);
    button.focus();
  });
  title.append(button, list);
}
