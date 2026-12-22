import { describe, expect, it } from 'vitest';
import { HEBREW } from '@torahmap/kit/controls/language.ts';
import type { Square } from '../src/data.ts';
import type { SentenceItem } from '../src/layout.ts';
import { LITURGY_OVERLAYS } from '../src/overlays/index.ts';

const item = (n: number, square: Partial<Square>): SentenceItem =>
  ({
    id: `s.${n}`,
    x: n,
    y: 0,
    size: 1,
    square: { id: `s.${n}`, piece: 0, repeats: 1, days: 1, ...square },
  }) as SentenceItem;

const overlay = (id: string) => LITURGY_OVERLAYS.find((o) => o.id === id)!;
const colorsOf = (id: string, items: SentenceItem[]) =>
  overlay(id).pictureFor({
    items,
    settings: undefined,
    data: undefined,
    focus: { hovered: null, pinned: null },
  }).colors;
const distinctHues = (colors: unknown[]) =>
  new Set(colors.map((c) => (c as number[]).map((v) => Math.round(v * 8)).join())).size;
const ONE_TO_FIVE = [1, 2, 3, 4, 5];

describe('the liturgy overlays', () => {
  it('offers repeats, sources and days', () => {
    expect(LITURGY_OVERLAYS.map((o) => o.id)).toEqual(['repeats', 'sources', 'days']);
  });

  it('colors repeats 1 to 5 differently', () => {
    const colors = colorsOf(
      'repeats',
      ONE_TO_FIVE.map((r, n) => item(n, { repeats: r })),
    );
    expect(distinctHues(colors)).toBe(5);
  });

  it('leaves a square with no counts its base color in repeats and days', () => {
    const uncounted = item(0, { repeats: undefined, days: undefined });
    expect(colorsOf('repeats', [uncounted])).toEqual([null]);
    expect(colorsOf('days', [uncounted])).toEqual([null]);
  });

  it('colors days 1 to 5 differently', () => {
    const colors = colorsOf(
      'days',
      ONE_TO_FIVE.map((d, n) => item(n, { days: d })),
    );
    expect(distinctHues(colors)).toBe(5);
  });

  it('colors each source part its own way and leaves an unquoted square its base color', () => {
    const parts = ['torah', 'prophets', 'psalms', 'writings'] as const;
    const colors = colorsOf('sources', [
      ...parts.map((part, n) => item(n, { sources: [{ part, ref: 'Genesis 1:1', words: [] }] })),
      item(9, {}),
    ]);
    expect(distinctHues(colors.slice(0, 4))).toBe(4);
    expect(colors[4]).toBeNull();
  });

  it('leaves a reading square its base color under every overlay', () => {
    const reading = item(0, {
      reading: true,
      repeats: 3,
      days: 3,
      sources: [{ part: 'torah', ref: 'x', words: [] }],
    });
    for (const { id } of LITURGY_OVERLAYS) expect(colorsOf(id, [reading])).toEqual([null]);
  });

  const marksOf = (square: Partial<Square>, text: string) => {
    const marked = overlay('sources').highlightItemText!(
      item(0, square),
      text,
      HEBREW,
      undefined,
      undefined,
    );
    const div = document.createElement('div');
    div.append(marked);
    expect(div.textContent).toBe(text);
    return [...div.querySelectorAll('mark')];
  };

  it('marks only the words that quote the verse, in a color', () => {
    const marks = marksOf(
      { sources: [{ part: 'torah', ref: 'Leviticus 8:34', words: [2, 5] }] },
      'ככתוב בתורתך צוה יהוה לעשת',
    );
    expect(marks.map((m) => m.textContent)).toEqual(['צוה יהוה לעשת']);
    expect(marks[0].style.background).not.toBe('');
  });

  it("marks each verse's words in its own part's color, in the order they come", () => {
    const marks = marksOf(
      {
        sources: [
          { part: 'writings', ref: 'Job 9:10', words: [2, 4] },
          { part: 'psalms', ref: 'Psalms 66:9', words: [0, 1] },
        ],
      },
      'א ב ג ד ה',
    );
    expect(marks.map((m) => m.textContent)).toEqual(['א', 'ג ד']);
    expect(marks[0].style.background).not.toBe(marks[1].style.background);
  });
});
