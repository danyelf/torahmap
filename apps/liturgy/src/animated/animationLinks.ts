// Links from a verse to the animated services that stop at it.

import { hostedUrl, SIDDUR } from '@torahmap/site';
import { memoByValue } from '@torahmap/utils';
import type { DaySlug } from '../days.ts';
import { animationsShown, type AnimationFiles } from './animations.ts';
import { writeLink } from './link.ts';
import { stopsOf, type ServiceFile } from './service.ts';

/** The first stop that holds each verse. */
const firstStops = memoByValue((file: ServiceFile): ReadonlyMap<string, number> => {
  const first = new Map<string, number>();
  stopsOf(file).forEach(({ place }, stop) => {
    for (const verse of place.verses) if (!first.has(verse)) first.set(verse, stop);
  });
  return first;
});

export interface NamedLink {
  name: string;
  href: string;
}

/**
 * A link to each of `day`'s animations that stops at one of `verses`, at its first stop for the
 * earliest listed; only those that play `service`, when given.
 */
export function animationLinks(
  day: DaySlug,
  verses: readonly string[],
  files: AnimationFiles,
  live: boolean,
  service?: string,
): NamedLink[] {
  const ofDay = animationsShown(live).filter((animation) => animation.day === day);
  return ofDay.flatMap(({ slug, name, services }) => {
    const file = files[slug];
    if (!file || (service && !services.some((played) => played === service))) return [];
    const stops = firstStops(file);
    const verse = verses.find((id) => stops.has(id));
    if (verse === undefined) return [];
    return {
      name: ofDay.length > 1 ? `Animated Torahmap: ${name}` : 'Animated Torahmap',
      href: hostedUrl(SIDDUR, writeLink({ service: slug, at: stops.get(verse)! }, ''), live),
    };
  });
}
