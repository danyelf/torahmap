import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { verseIdOfRef } from '@torahmap/link/tanakh';
import {
  STRUCTURE_FILE,
  amudIndex,
  textsFile,
  type TalmudStructure,
  type TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { CORRECTIONS_FILE, corrected, place, wordsAt, type Correction } from '../corrections.ts';

const shown = (text: string, words: string) =>
  wordsAt(text, words).map(({ start, end }) => text.slice(start, end));

describe('wordsAt', () => {
  it('matches the words past points, and not a prefix joined by a quote mark', () => {
    expect(shown('אָמַר מִ״לֹּא תִשָּׂא״ וְעוֹד', 'לא תשא')).toEqual(['לֹּא תִשָּׂא']);
  });

  it('matches whole words only', () => {
    expect(shown('לֹא תִּגְנֹבוּ, לֹא תִּגְנֹב', 'לא תגנב')).toEqual(['לֹא תִּגְנֹב']);
  });

  it('ends on a geresh only where the words do', () => {
    expect(shown('׳אֲשֶׁר חָטָא בָּהּ׳״', 'אשר חטא בה')).toEqual(['אֲשֶׁר חָטָא בָּהּ']);
    expect(shown('מַעַל בַּה׳״', 'מעל בה׳')).toEqual(['מַעַל בַּה׳']);
  });

  it('finds every place the words are', () => {
    expect(shown('״וּמוֹרָה״ וְ״וּמוֹרָה״', 'ומורה')).toEqual(['וּמוֹרָה', 'וּמוֹרָה']);
  });
});

describe('corrected', () => {
  const text = 'אמר ״לֹא תִשָּׂא״ ועוד ״זָכוֹר״ ועוד ״זָכוֹר״';
  const amudim = [[text]];
  // A link over the start of the segment, and a reference after the first ״זכור״.
  const over = text.indexOf('ועוד');
  const after = text.lastIndexOf('ועוד');
  const citations = {
    0: {
      0: [
        { start: 0, end: over, verse: 'Exodus.20.7' },
        { start: after, end: after, verse: 'Exodus.20.8', reference: '(שמות כ, ז)' },
      ],
    },
  };
  const fix = (entries: Correction[], given: TalmudTractateText['citations'] = citations) =>
    corrected('Berakhot', { daf: 2, amud: 'a' }, amudim, given, entries);
  const linked = (out: TalmudTractateText['citations']) =>
    out[0][0].map((c) => [c.verse, c.reference ?? text.slice(c.start, c.end)]);
  const segment = 'Berakhot 2a:1';

  it('moves a link onto its words', () => {
    const out = fix([{ segment, verse: 'Exodus 20:7', words: 'לא תשא' }]);
    expect(linked(out)).toEqual([
      ['Exodus.20.7', 'לֹא תִשָּׂא'],
      ['Exodus.20.8', '(שמות כ, ז)'],
    ]);
  });

  it('turns a reference into a link on the place `occurrence` says, of the verse meant', () => {
    const entry = { segment, verse: 'Exodus 20:8', meant: 'Exodus 20:9', words: 'זכור' };
    const out = fix([{ ...entry, occurrence: 2 }]);
    const second = text.lastIndexOf('זָכוֹר');
    expect(out[0][0][1]).toEqual({ start: second, end: second + 6, verse: 'Exodus.20.9' });
  });

  it('leaves the citations it is given alone, and other tractates’ entries', () => {
    fix([{ segment, verse: 'Exodus 20:7', words: 'לא תשא' }]);
    expect(citations[0][0][0].end).toBe(over);
    expect(fix([{ segment: 'Shabbat 2a:1', verse: 'Exodus 20:7', words: 'x' }])).toEqual(citations);
  });

  it('fails, naming the entry, where it no longer matches', () => {
    const entry = { segment, verse: 'Exodus 20:7', words: 'לא תשא' };
    const fails = (e: Correction, why: RegExp, given = citations) => {
      expect(() => fix([e], given)).toThrow(why);
      expect(() => fix([e], given)).toThrow(e.segment);
    };
    fails({ ...entry, segment: 'Berakhot 2a:2' }, /no such segment/);
    fails({ ...entry, verse: 'Exodus 20:9' }, /no link of that verse/);
    fails({ ...entry, words: 'לא תגנב' }, /no "לא תגנב"/);
    fails({ ...entry, verse: 'Exodus 20:8', words: 'זכור' }, /occurrence/);
    fails({ ...entry, verse: 'Exodus 20:8', words: 'זכור', occurrence: 3 }, /no such occurrence/);
    const twice = { 0: { 0: [citations[0][0][0], { ...citations[0][0][0], start: 1 }] } };
    fails(entry, /two links of that verse/, twice);
  });

  it('fails where links overlap once every entry is made', () => {
    const swap: Correction[] = [
      { segment, verse: 'Exodus 20:8', words: 'לא תשא' },
      { segment, verse: 'Exodus 20:7', words: 'זכור', occurrence: 1 },
    ];
    expect(linked(fix(swap))).toEqual([
      ['Exodus.20.8', 'לֹא תִשָּׂא'],
      ['Exodus.20.7', 'זָכוֹר'],
    ]);
    expect(() => fix(swap.slice(0, 1))).toThrow(/links overlap/);
  });
});

describe('the shipped corrections', () => {
  const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
  const entries = read<Correction[]>(CORRECTIONS_FILE);
  const { tractates } = read<TalmudStructure>(`public/data/${STRUCTURE_FILE}`);

  it('each links its verse on its words in the shipped text', () => {
    for (const e of entries) {
      const p = place(e.segment);
      const first = tractates.find((t) => t.name === p.tractate)!.amudim[0];
      const ai = amudIndex(p.daf, p.amud, first);
      const t = read<TalmudTractateText>(`public/data/${textsFile(p.tractate)}`);
      const text = t.amudim[ai][p.segment];
      const at = wordsAt(text, e.words)[(e.occurrence ?? 1) - 1];
      const verse = verseIdOfRef(e.meant ?? e.verse);
      expect(t.citations[ai][p.segment], e.segment).toContainEqual({ ...at, verse });
    }
  });
});
