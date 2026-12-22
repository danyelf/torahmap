import { beforeEach, describe, expect, it } from 'vitest';
import type { Said } from '../src/data.ts';
import type { DaySlug } from '../src/days.ts';
import type { SentenceItem } from '../src/layout.ts';
import { daysOverlay } from '../src/overlays/days.ts';

const said: Said = {
  sections: [
    { day: 'weekday', service: "Ma'ariv" },
    { day: 'shabbat', service: 'Friday night', section: 'Kabbalat Shabbat' },
    { day: 'shabbat', service: 'Shacharit', section: 'Nishmat' },
    { day: 'shabbat', service: 'Shacharit', section: 'The Amida' },
    { day: 'yom-tov', service: 'Musaf' },
    { day: 'rosh-hashanah', service: 'Musaf' },
    { day: 'yom-kippur', service: "Ne'ila" },
  ],
  said: [],
};
const FIRST: Record<string, number> = {
  weekday: 0,
  shabbat: 1,
  'yom-tov': 4,
  'rosh-hashanah': 5,
  'yom-kippur': 6,
};

/** A square whose sentence is said in these sections, and the data that says so. */
function sentence(...sections: number[]) {
  const data = {
    said: { ...said, said: [sections.map((n): [number, string] => [n, `there.${n}`])] },
  };
  return { item: { id: 's.0', square: { id: 's.0', piece: 0, said: 0 } } as SentenceItem, data };
}
const saidOn = (...days: DaySlug[]) => sentence(...days.map((day) => FIRST[day]));
const tooShort = {
  ...sentence(),
  item: { id: 's.0', square: { id: 's.0', piece: 0 } } as SentenceItem,
};

const colorOn = (map: DaySlug, { item, data }: ReturnType<typeof sentence>) =>
  daysOverlay(map, 'at').pictureFor({
    items: [item],
    settings: undefined,
    data,
    focus: { hovered: null, pinned: null },
  }).colors[0];
const popup = ({ item, data }: ReturnType<typeof sentence>, pinned = true) =>
  daysOverlay('weekday', 'at').renderSidebarInfo!(item, pinned, undefined, data);
const linksIn = (box: HTMLElement | null) => [...box!.querySelectorAll('a')];

describe('the colors of the Days overlay', () => {
  const ALL: DaySlug[] = ['weekday', 'shabbat', 'yom-tov', 'rosh-hashanah', 'yom-kippur'];
  const ONLY: DaySlug[] = ['yom-kippur'];
  const FESTIVE = ALL.slice(1);
  const HIGH: DaySlug[] = ['rosh-hashanah', 'yom-kippur'];
  const WEEKDAY_KIPPUR: DaySlug[] = ['weekday', 'yom-kippur'];
  const OTHER: DaySlug[] = ['shabbat', 'yom-kippur'];

  it('sets apart one day, every day, each named mix and the other mixes', () => {
    const colors = [ONLY, ALL, FESTIVE, HIGH, WEEKDAY_KIPPUR, OTHER].map((days) =>
      JSON.stringify(colorOn('yom-kippur', saidOn(...days))),
    );
    expect(new Set(colors).size).toBe(colors.length);
  });

  it('gives a mix the same color on every map of its days', () => {
    for (const mix of [ALL, FESTIVE, HIGH, WEEKDAY_KIPPUR, OTHER]) {
      const colors = mix.map((map) => JSON.stringify(colorOn(map, saidOn(...mix))));
      expect(new Set(colors).size).toBe(1);
    }
  });

  it('gives every mix without a color of its own the same one', () => {
    const other = colorOn('yom-kippur', saidOn(...OTHER));
    const fourWithWeekday = saidOn('weekday', 'shabbat', 'yom-tov', 'yom-kippur');
    expect(colorOn('yom-kippur', fourWithWeekday)).toEqual(other);
    expect(colorOn('weekday', saidOn('weekday', 'shabbat'))).toEqual(other);
  });

  it('lists in the legend only the mixes its map can have', () => {
    const entries = (map: DaySlug) =>
      daysOverlay(map, 'at').summary!(undefined, { said }).swatches![0].length;
    expect(ALL.map(entries)).toEqual([4, 4, 4, 5, 6]);
  });

  it('leaves a sentence too short to count its base color', () => {
    expect(colorOn('weekday', tooShort)).toBeNull();
  });
});

describe('the popup under the Days overlay', () => {
  beforeEach(() => history.replaceState(null, '', '/liturgy/?day=weekday&overlay=days&zoom=3'));

  it('links each service of a day that says the sentence in several sections', () => {
    const links = linksIn(popup(sentence(0, 1, 2, 3)));
    expect(links.map((a) => a.textContent)).toEqual(['Friday night', 'Shacharit']);
    expect(links.map((a) => new URL(a.href).searchParams.get('at'))).toEqual([
      'there.1',
      'there.2',
    ]);
  });

  it('names the section when the day has only one, unless the service has no other', () => {
    const links = linksIn(popup(sentence(0, 2, 4)));
    expect(links.map((a) => a.textContent)).toEqual(['Shacharit › Nishmat', 'Musaf']);
  });

  it('follows the address as it stands when the reader reaches for a link', () => {
    const [link] = linksIn(popup(saidOn('weekday', 'yom-kippur')));
    history.replaceState(null, '', '/liturgy/?day=weekday&overlay=days&zoom=5&search=x');
    link.dispatchEvent(new Event('pointerdown'));
    expect(Object.fromEntries(new URL(link.href).searchParams)).toEqual({
      day: 'yom-kippur',
      at: 'there.6',
      overlay: 'days',
      zoom: '5',
      search: 'x',
    });
  });

  it('lists links only once pinned, and none for a sentence of one day', () => {
    expect(popup(saidOn('weekday', 'shabbat'), false)).toBeNull();
    expect(popup(saidOn('weekday'))).toBeNull();
  });

  it('says nothing of a sentence too short to count', () => {
    expect(popup(tooShort)).toBeNull();
    const { item, data } = tooShort;
    expect(daysOverlay('weekday', 'at').getHoverInfo!(item, undefined, data)).toBeNull();
  });
});
