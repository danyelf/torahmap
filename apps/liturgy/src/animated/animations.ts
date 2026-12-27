// The animated services, which the siddur's page plays, and what each covers of the liturgy map.

import { SIDDUR } from '@torahmap/site';
import { optional } from '@torahmap/kit/data/files.ts';
import type { OptionalFile } from '@torahmap/kit/contracts/overlay.ts';
import type { DaySlug } from '../days.ts';
import { SERVICE_FILE, type ServiceFile } from './service.ts';

export const ANIMATIONS = [
  /** `services` are the day's own, by slug; `name` tells the day's animations apart. */
  { slug: 'shabbat-morning', name: 'morning', day: 'shabbat', services: ['shacharit', 'musaf'] },
] as const satisfies readonly {
  slug: string;
  name: string;
  day: DaySlug;
  services: readonly string[];
}[];

export type Animation = (typeof ANIMATIONS)[number];
export type AnimationSlug = Animation['slug'];

/** Each animation's file, by its slug. */
export type AnimationFiles = { [slug in AnimationSlug]?: ServiceFile | null };

/** The animations a page can link to, `day`'s alone when given: none where the site lacks theirs. */
export const animationsShown = (live: boolean, day?: DaySlug): readonly Animation[] =>
  live && !SIDDUR.live ? [] : ANIMATIONS.filter((animation) => !day || animation.day === day);

/** The files of `animations`, for an overlay that links to them once they are in. */
export const animationFiles = (
  animations: readonly Animation[],
): { [slug in AnimationSlug]?: OptionalFile } =>
  Object.fromEntries(animations.map(({ slug }) => [slug, optional(SERVICE_FILE(slug))]));
