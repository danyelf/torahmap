import { describe, expect, it } from 'vitest';
import type { TalmudStructure } from '@torahmap/talmud/data.ts';
import { citedVerses } from '../verses.ts';

const amud = (daf: number, side: 'a' | 'b') => ({
  daf,
  amud: side,
  segmentCount: 2,
  perekIdx: 0,
  mishnahMask: [false, false],
});
const tractate = (name: string) => ({
  name,
  hebrewName: name,
  seder: '',
  amudim: [amud(2, 'a'), amud(2, 'b')],
  perakim: [],
});
const structure: TalmudStructure = { tractates: [tractate('Berakhot'), tractate('Bava Kamma')] };
const cites = (verse: string) => ({ start: 0, end: 1, verse });

describe('the verses the Talmud cites', () => {
  it('lists each citing segment once, whichever language cites the verse, in order', () => {
    const { cited } = citedVerses(structure, [
      {
        citations: { 1: { 1: [cites('Genesis.1.1')] } },
        englishCitations: { 0: { 0: [cites('Genesis.1.1')] }, 1: { 1: [cites('Genesis.1.1')] } },
      },
      {
        citations: { 0: { 0: [cites('Genesis.1.1'), cites('Exodus.2.3')] } },
        englishCitations: {},
      },
    ]);
    expect(cited).toEqual({
      'Genesis.1.1': { 0: ['2a.1', '2b.2'], 1: ['2a.1'] },
      'Exodus.2.3': { 1: ['2a.1'] },
    });
  });
});
