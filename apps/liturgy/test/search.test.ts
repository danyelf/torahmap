import { afterEach, describe, expect, it } from 'vitest';
import type { TermSettings } from '@torahmap/search';
import type { Sentences, Structure, Texts } from '../src/data.ts';
import { computeLayout } from '../src/layout.ts';
import { DAYS } from '../src/days.ts';
import {
  countsByDay,
  liturgySearch,
  sentenceEntries,
  type LiturgySearchData,
} from '../src/search.ts';

const structure: Structure = {
  day: 'weekday',
  services: [
    {
      name: 'Shacharit',
      he: 'שם',
      slug: 'shacharit',
      sections: [
        {
          name: 'Pesukei DeZimra',
          he: 'שם',
          prayers: [
            {
              name: 'Ashrei',
              he: 'שם',
              squares: [
                { id: 'shacharit.0', piece: 0, repeats: 1, said: 0 },
                { id: 'shacharit.1', piece: 0, repeats: 1, said: 0 },
                { id: 'shacharit.2', piece: 1, repeats: 1, said: 0 },
                { id: 'shacharit.3', piece: 1, repeats: 1, said: 0, reading: true },
              ],
            },
          ],
        },
      ],
    },
  ],
};
const texts: Texts = {
  he: {
    'shacharit.0': 'אַשְׁרֵי יוֹשְׁבֵי בֵיתֶךָ',
    'shacharit.1': 'עוֹד יְהַלְלוּךָ סֶּלָה',
    'shacharit.2': 'וְ',
  },
  pieces: [{ ref: 'Siddur, Ashrei 3' }, { ref: 'X 1' }],
};
const data = { structure, texts, sentences: null };
const items = computeLayout(structure).items;
const settings = (term: string): TermSettings =>
  liturgySearch('weekday').tool.settingsFromUrl!({ search: term, mode: 's' });

const found = (term: string): string[] => {
  const { colors } = liturgySearch('weekday').tool.pictureFor({
    items,
    settings: settings(term),
    data,
    focus: { hovered: null, pinned: null },
  });
  return items.filter((_, i) => colors[i] !== null).map((i) => i.id);
};

describe('what liturgy search finds', () => {
  it('finds a Hebrew word in the squares whose sentence holds it, ignoring vowels', () => {
    expect(found('אשרי')).toEqual(['shacharit.0']);
    expect(found('יהללוך')).toEqual(['shacharit.1']);
  });

  it('never makes a reading square an entry, though its piece holds the word', () => {
    expect([...sentenceEntries(data)].map((e) => e.id)).not.toContain('shacharit.3');
    expect(found('happy')).not.toContain('shacharit.3');
  });
});

/** The file for a weekday saying `texts`, and other days saying these. */
const sentences: Sentences = {
  days: DAYS.map(({ slug }) => slug),
  sentences: [
    [texts.he['shacharit.0'], [1, 2, 0, 1, 0]],
    [texts.he['shacharit.1'], [1, 0, 0, 3, 0]],
    [texts.he['shacharit.2'], [1, 0, 0, 0, 0]],
    ['אַשְׁרֵי הָעָם', [0, 0, 0, 4, 0]],
    ['אַשְׁרֵי יְהַלְלוּךָ', [0, 0, 0, 1, 0]],
  ],
};

describe('how many sentences each day has', () => {
  const counts = (search: string, mode = 's') => [
    ...countsByDay(
      sentences,
      liturgySearch('weekday').tool.settingsFromUrl!({ search, mode }),
    ).values(),
  ];

  it('counts every square that says a sentence holding the word', () => {
    expect(counts('אשרי')).toEqual([1, 2, 0, 6, 0]);
  });

  it('counts a sentence holding two of the words once', () => {
    expect(counts('אשרי, יהללוך')).toEqual([2, 2, 0, 9, 0]);
  });

  it('matches whole words when the search does', () => {
    expect(counts('אשר')).toEqual([1, 2, 0, 6, 0]);
    expect(counts('אשר', 'w')).toEqual([0, 0, 0, 0, 0]);
  });

  it('agrees with what the day’s own search finds', () => {
    for (const term of ['אשרי', 'יהללוך', 'אשרי, יהללוך'])
      expect(counts(term)[0]).toBe(found(term).length);
  });
});

describe('the line of other days', () => {
  const { tool } = liturgySearch('weekday');
  const container = document.createElement('div');
  const draw = (settings: TermSettings, given: LiturgySearchData) =>
    tool.renderControls!(
      container,
      settings,
      () => {},
      given,
      () => {},
    );
  const links = () => [...container.querySelectorAll<HTMLAnchorElement>('.search-other-days a')];
  const daysLinked = () =>
    links().map((a) => new URL(a.href, 'https://example.org').searchParams.get('day'));

  afterEach(() => {
    tool.destroy!();
    history.replaceState(null, '', '/');
  });

  it('links each other day that has the phrase, and leaves out one without it', () => {
    draw(settings('אשרי'), { ...data, sentences });
    expect(daysLinked()).toEqual(['shabbat', 'rosh-hashanah']);
  });

  it('is absent with no word typed, no day to name, or no file', () => {
    for (const [term, file] of [
      ['', sentences],
      ['קדיש', sentences],
      ['אשרי', null],
    ] as const) {
      draw(settings(term), { ...data, sentences: file });
      expect(container.querySelector('.search-other-days')).toBeNull();
    }
  });

  it('keeps the search and its mode as they stand when the reader reaches for a link', () => {
    draw(settings('אשרי'), { ...data, sentences });
    history.replaceState(null, '', '/?day=weekday&search=x&mode=w&at=shacharit.0');
    const [link] = links();
    link.dispatchEvent(new Event('pointerenter'));
    const { searchParams } = new URL(link.href, 'https://example.org');
    expect(Object.fromEntries(searchParams)).toEqual({ day: 'shabbat', search: 'x', mode: 'w' });
  });

  it('appears when its file lands, leaving the results scrolled where they were', () => {
    const searched = settings('אשרי');
    draw(searched, data);
    const list = container.querySelector('#search-results')!;
    list.scrollTop = 40;
    draw(searched, { ...data, sentences });
    expect(daysLinked()).toEqual(['shabbat', 'rosh-hashanah']);
    expect(list.scrollTop).toBe(40);
  });
});
