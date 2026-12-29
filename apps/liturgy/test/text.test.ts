import { describe, expect, it } from 'vitest';
import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { structureFile, textsFile, type Structure, type Texts } from '../src/data.ts';
import { liturgyText } from '../src/text.ts';

const structure: Structure = {
  day: 'shabbat',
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
              ],
            },
          ],
        },
        {
          name: 'Reading of the Torah',
          he: 'שם',
          prayers: [
            {
              name: 'Torah reading',
              he: 'שם',
              squares: [{ id: 'shacharit.2', piece: 1, repeats: 1, said: 0, reading: true }],
            },
          ],
        },
      ],
    },
  ],
};

const texts: Texts = {
  he: { 'shacharit.0': 'אַשְׁרֵי יוֹשְׁבֵי בֵיתֶךָ', 'shacharit.1': 'עוֹד יְהַלְלוּךָ סֶּלָה' },
  pieces: [
    { ref: 'The Koren Shalem Siddur; Ashkenaz, Shabbat, Ashrei 3' },
    { ref: 'The Koren Shalem Siddur; Ashkenaz, Shabbat, Reading of the Torah 9' },
  ],
};

const text = liturgyText('shabbat');
const open = text.open(new Map([[structureFile('shabbat'), structure]]));
const loaded = new Map<string, unknown>([[textsFile('shabbat'), texts]]);
const item = (id: string) => open.items.find((i) => i.id === id)!;

describe('the liturgy as a text', () => {
  it('writes its day into every link and loads that day’s structure first', () => {
    expect(text.link.fixed).toEqual({ day: 'shabbat' });
    expect(text.files.first).toEqual([structureFile('shabbat')]);
  });

  it('gives a square’s text from that day’s texts, in Hebrew alone', () => {
    expect(text.languages).toEqual([HEBREW]);
    for (const language of text.languages)
      expect(text.files.popup(item('shacharit.0'), language)).toBe(textsFile('shabbat'));
  });

  it('shows a sentence’s Hebrew, where it stands, and its piece on Sefaria', () => {
    const popup = open.popupText(item('shacharit.1'), loaded, null);
    expect(popup.hebrew).toBe(texts.he['shacharit.1']);
    expect(popup.ref).toContain('Pesukei DeZimra');
    expect(popup.ref).toContain('Ashrei');
    expect(popup.link).toBe(
      'https://www.sefaria.org/The_Koren_Shalem_Siddur;_Ashkenaz,_Shabbat,_Ashrei.3',
    );
  });

  it('shows no text for a reading square, under a reference unlike a sentence’s', () => {
    const popup = open.popupText(item('shacharit.2'), loaded, null);
    expect(popup.hebrew).toBe('');
    expect(popup.english).toBe('');
    expect(popup.ref).not.toBe(open.popupText(item('shacharit.0'), loaded, null).ref);
  });

  it('says when a sentence is said, if only on some days', () => {
    const square = item('shacharit.0');
    const marked = { ...square, square: { ...square.square, when: 'on Purim' } };
    const detail = open.popupText(marked, loaded, null).refDetail;
    expect(detail?.textContent).toMatch(/on purim/i);
    expect(open.popupText(square, loaded, null).refDetail).toBeUndefined();
  });

  it('shows no text before the texts file is in', () => {
    const popup = open.popupText(item('shacharit.0'), new Map(), null);
    expect(popup.hebrew).toBe('');
    expect(popup.english).toBe('');
  });

  it('steps with the arrow keys the way a row runs', () => {
    const [first, next] = [item('shacharit.0'), item('shacharit.1')];
    expect(next.y).toBe(first.y);
    expect(text.site.direction).toBe(next.x > first.x ? 'ltr' : 'rtl');
  });

  it('rings reading squares and no others', () => {
    const ring = (id: string) => open.baseRing!(item(id), open.items.indexOf(item(id)));
    expect(ring('shacharit.2')).not.toBeNull();
    expect(ring('shacharit.0')).toBeNull();
  });
});

describe('the sources line in the popup', () => {
  const quoting = {
    ...structure,
    services: [
      {
        ...structure.services[0],
        sections: [
          {
            name: 'S',
            he: 'שם',
            prayers: [
              {
                name: 'P',
                he: 'שם',
                squares: [
                  {
                    id: 'shacharit.0',
                    piece: 0,
                    repeats: 1,
                    said: 0,
                    sources: [
                      { part: 'psalms', ref: 'Psalms 84:5', words: [] },
                      { part: 'prophets', ref: 'II Samuel 7:14', words: [] },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const quotingOpen = text.open(new Map([[structureFile('shabbat'), quoting]]));
  const quoter = quotingOpen.items[0];
  const on = (id: string) => {
    const tool = quotingOpen.overlays.find((o) => o.id === id)!;
    return { tool, settings: undefined, data: undefined };
  };

  it('carries the verse’s ref under the sources overlay and not otherwise', () => {
    const shown = quotingOpen.popupText(quoter, loaded, on('sources'));
    expect(shown.refDetail?.textContent).toContain('Psalms 84:5');
    expect(quotingOpen.popupText(quoter, loaded, on('days')).refDetail).toBeUndefined();
    expect(quotingOpen.popupText(quoter, loaded, null).refDetail).toBeUndefined();
  });

  it('links each verse to itself on the Tanakh map, close up, with its Liturgy overlay', () => {
    const line = quotingOpen.popupText(quoter, loaded, on('sources')).refDetail as Element;
    const links = [...line.querySelectorAll('a')].map((a) => {
      const url = new URL(a.getAttribute('href')!, 'https://preview.example.dev/liturgy/');
      return [a.textContent, url.pathname, Object.fromEntries(url.searchParams)];
    });
    const view = { overlay: 'liturgy', zoom: '3.5' };
    expect(links).toEqual([
      ['Psalms 84:5', '/', { verse: 'Psalms.84.5', ...view }],
      ['II Samuel 7:14', '/', { verse: 'II.Samuel.7.14', ...view }],
    ]);
  });
});
