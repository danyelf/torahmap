// The five days the map shows, one page each, named by the link.

export const DAYS = [
  { slug: 'weekday', name: 'Weekday' },
  { slug: 'shabbat', name: 'Shabbat' },
  { slug: 'yom-tov', name: 'Yom Tov' },
  { slug: 'rosh-hashanah', name: 'Rosh Hashanah' },
  { slug: 'yom-kippur', name: 'Yom Kippur' },
] as const;

export type DaySlug = (typeof DAYS)[number]['slug'];

/** The link's parameter naming the day. */
export const DAY_KEY = 'day';

/** The day a link's query names; the weekday for none or an unknown one. */
export function dayFrom(search: string): DaySlug {
  const named = new URLSearchParams(search).get(DAY_KEY);
  return DAYS.find((day) => day.slug === named)?.slug ?? DAYS[0].slug;
}

const NAMES: Record<DaySlug, string> = Object.fromEntries(
  DAYS.map((d) => [d.slug, d.name]),
) as Record<DaySlug, string>;

export function dayName(slug: DaySlug): string {
  return NAMES[slug];
}
