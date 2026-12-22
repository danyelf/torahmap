// Which of the five days say each sentence, and links to where they say it.

import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { memoByValue } from '@torahmap/utils';
import { SAID_FILE, type Said } from '../data.ts';
import { squareLink } from '../dayLink.ts';
import { DAYS, dayName, type DaySlug } from '../days.ts';
import type { SentenceItem } from '../layout.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

interface Kind {
  color: string;
  name: string;
  holds(days: DaySlug[]): boolean;
}

/** The sentences said on exactly these days, named in the days' order. */
const exactly = (color: string, name: string, ...mix: DaySlug[]) => ({
  color,
  name,
  mix,
  holds: (days: DaySlug[]) => days.join() === mix.join(),
});

// Checked together to stay apart for color-blind readers, and to show on the dark background.
const ONLY: Kind = { color: '#c9ced4', name: 'Only this day', holds: (days) => days.length === 1 };
const EVERY: Kind = {
  color: '#218352',
  name: 'Every day',
  holds: (days) => days.length === DAYS.length,
};
const MIXES = [
  exactly(
    '#19a1e6',
    `Every day but ${dayName('weekday')}`,
    ...DAYS.map(({ slug }) => slug).filter((slug) => slug !== 'weekday'),
  ),
  exactly(
    '#b234b2',
    `${dayName('rosh-hashanah')} and ${dayName('yom-kippur')}`,
    'rosh-hashanah',
    'yom-kippur',
  ),
  exactly('#f9c31f', `${dayName('weekday')} and ${dayName('yom-kippur')}`, 'weekday', 'yom-kippur'),
];
const OTHER: Kind = { color: '#af986a', name: 'Other mixes', holds: () => true };

export interface DaysData {
  said: Said;
}

/** A place that says a sentence: the section's day and names, and the first square there. */
type Place = Said['sections'][number] & { id: string };

function placesOf({ square }: SentenceItem, { said }: DaysData): Place[] {
  if (square.said === undefined) return [];
  return said.said[square.said].map(([section, id]) => ({ ...said.sections[section], id }));
}

/** The days that say each sentence of the file, in the days' order. */
const daysBySentence = memoByValue(({ sections, said }: Said): DaySlug[][] =>
  said.map((places) => {
    const days = new Set(places.map(([section]) => sections[section].day));
    return DAYS.map(({ slug }) => slug).filter((slug) => days.has(slug));
  }),
);

/** The days that say a square's sentence; none for one too short to count. */
const daysOf = ({ square }: SentenceItem, { said }: DaysData): DaySlug[] =>
  square.said === undefined ? [] : daysBySentence(said)[square.said];

/** One place for each service of `places`, all on one day; its section is named only when there is no other. */
function linksOf(places: Place[]): { name: string; id: string }[] {
  if (places.length === 1) {
    const [{ service, section, id }] = places;
    return [{ name: section ? `${service} › ${section}` : service, id }];
  }
  return places
    .filter(({ service }, i) => places.findIndex((p) => p.service === service) === i)
    .map(({ service, id }) => ({ name: service, id }));
}

function placeLink(name: string, day: DaySlug, squareKey: string, id: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.textContent = name;
  // The address changes as the reader zooms and searches, so the link is built again as they reach for it.
  const aim = () => {
    link.href = squareLink(location.search, day, squareKey, id);
  };
  aim();
  for (const reach of ['pointerenter', 'pointerdown', 'focus']) link.addEventListener(reach, aim);
  return link;
}

/** The overlay on `day`'s map, whose links name a square by `squareKey`. */
export function daysOverlay(
  day: DaySlug,
  squareKey: string,
): Overlay<SentenceItem, unknown, DaysData> {
  const kinds: Kind[] = [ONLY, EVERY, ...MIXES.filter(({ mix }) => mix.includes(day)), OTHER];

  return {
    ...swatchOverlay<DaysData>(
      {
        id: 'days',
        name: 'Days',
        description: 'Which of the five days each sentence is said on.',
      },
      swatches(
        kinds.map((kind) => kind.color),
        kinds.map((kind) => kind.name),
      ),
      (item, data) => {
        const days = daysOf(item, data);
        return days.length === 0 ? null : kinds.findIndex((kind) => kind.holds(days));
      },
    ),
    data: { said: SAID_FILE },

    getHoverInfo(item, _settings, data) {
      const days = daysOf(item, data);
      if (days.length === 0) return null;
      return `Said ${days.length === 1 ? 'only ' : ''}on ${days.map(dayName).join(', ')}`;
    },

    renderSidebarInfo(item, isPinned, _settings, data) {
      const elsewhere = daysOf(item, data).filter((slug) => slug !== day);
      if (!isPinned || elsewhere.length === 0) return null;
      const places = placesOf(item, data);
      const box = document.createElement('div');
      box.className = 'other-days';
      const heading = document.createElement('div');
      heading.textContent = 'Also said on';
      box.append(heading);
      for (const slug of elsewhere) {
        const name = document.createElement('span');
        name.textContent = dayName(slug);
        const links = document.createElement('span');
        linksOf(places.filter((place) => place.day === slug)).forEach((link, i) => {
          links.append(...(i ? [' · '] : []), placeLink(link.name, slug, squareKey, link.id));
        });
        box.append(name, links);
      }
      return box;
    },
  };
}
