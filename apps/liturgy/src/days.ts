// The five days the map shows, one page each, named by the link.

export const DAYS = [
  { slug: 'weekday', name: 'Weekday', he: 'חול' },
  { slug: 'shabbat', name: 'Shabbat', he: 'שבת' },
  { slug: 'yom-tov', name: 'Yom Tov', he: 'יום טוב' },
  { slug: 'rosh-hashanah', name: 'Rosh Hashanah', he: 'ראש השנה' },
  { slug: 'yom-kippur', name: 'Yom Kippur', he: 'יום כיפור' },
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
