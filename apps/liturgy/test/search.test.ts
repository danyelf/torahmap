import { describe, expect, it } from 'vitest';
import type { TermSettings } from '@torahmap/search';
import type { Structure, Texts } from '../src/data.ts';
import { computeLayout } from '../src/layout.ts';
import { liturgySearch, sentenceEntries } from '../src/search.ts';

const structure: Structure = {
  day: 'weekday',
  services: [
    {
      name: 'Shacharit',
      slug: 'shacharit',
      sections: [
        {
          name: 'Pesukei DeZimra',
          prayers: [
            {
              name: 'Ashrei',
              squares: [
                { id: 'shacharit.0', piece: 0, repeats: 1, days: 5 },
                { id: 'shacharit.1', piece: 0, repeats: 1, days: 5 },
                { id: 'shacharit.2', piece: 1, repeats: 1, days: 5 },
                { id: 'shacharit.3', piece: 1, repeats: 1, days: 5, reading: true },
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
  pieces: [
    { en: 'Happy are those who dwell.', ref: 'Siddur, Ashrei 3' },
    { en: 'Happy', ref: 'X 1' },
  ],
};
const data = { structure, texts };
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

  it('finds an English word in every square of the piece that holds it', () => {
    expect(found('dwell')).toEqual(['shacharit.0', 'shacharit.1']);
  });

  it('never makes a reading square an entry, though its piece holds the word', () => {
    expect([...sentenceEntries(data)].map((e) => e.id)).not.toContain('shacharit.3');
    expect(found('happy')).not.toContain('shacharit.3');
  });
});
