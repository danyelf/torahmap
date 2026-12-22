import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Color } from '@torahmap/utils';
import { NONE } from '../../../src/overlays/heatmap';
import { liturgyOverlay as overlay, type LiturgyData } from '../../../src/overlays/liturgy';
import { createVerse } from '../../helpers/fixtures';
import { assertNamedEnds, assertValidColor } from '../../helpers/assertions';
import { hostOverlay } from '../../helpers/overlayHost';

const often = createVerse({ book: 'Exodus', chapter: 3, verse: 6 });
const seldom = createVerse({ book: 'I Samuel', chapter: 2, verse: 1 });
const once = createVerse({ book: 'Leviticus', chapter: 8, verse: 34 });
const never = createVerse({ book: 'Exodus', chapter: 3, verse: 7 });

const data: LiturgyData = {
  verses: {
    days: ['weekday', 'yom-kippur'],
    quoted: { 'Exodus 3:6': [3, 13], 'I Samuel 2:1': [1, 1], 'Leviticus 8:34': [0, 1] },
  },
};
const host = hostOverlay(overlay, data);
const colorOf = (verse: typeof often) => host.getItemColor(verse) as Color;

describe('the Liturgy overlay', () => {
  it('colors a verse by its times over all the days, and one never quoted apart', () => {
    for (const verse of [often, seldom, once]) assertValidColor(colorOf(verse));
    expect(new Set([often, seldom, once, never].map((v) => colorOf(v).join())).size).toBe(4);
    expect(colorOf(never)).toEqual(NONE);
  });

  it('says how many times, and on which days', () => {
    const info = host.getHoverInfo(often)!;
    expect(info).toMatch(/16.*Weekday 3.*Yom Kippur 13/);
  });

  it('names only the days that quote the verse', () => {
    const info = host.getHoverInfo(once)!;
    expect(info).toContain('Yom Kippur');
    expect(info).not.toContain('Weekday');
  });

  it('says something of a verse never quoted, naming no day', () => {
    const info = host.getHoverInfo(never);
    expect(info).toBeTruthy();
    expect(info).not.toMatch(/Weekday|Yom Kippur/);
  });

  it('draws its legend up to the most quoted verse, and none before the data is in', () => {
    const container = document.createElement('div');
    host.renderLegend(container);
    const ticks = [...container.querySelectorAll('.tick')].map((t) => t.textContent);
    expect(ticks.at(-1)).toBe('16');
    overlay.renderLegend!(container, undefined, null);
    expect(container.innerHTML).toBe('');
  });

  it('names the ends of its strip in the legend card', () => {
    assertNamedEnds(host.summary());
  });
});

// The Guided Tour says so of the verse it shows.
it('the most quoted verse that names Abraham is Exodus 3:6', () => {
  const shipped = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
  const { quoted } = shipped(overlay.data!.verses as string) as LiturgyData['verses'];
  const texts = shipped('all-texts.json');
  const naming = Object.entries(quoted).filter(([ref]) => {
    const [, book, chapter, verse] = /^(.+) (\d+):(\d+)$/.exec(ref)!;
    return texts[book][chapter][verse].en.includes('Abraham');
  });
  const times = ([, counts]: (typeof naming)[number]) => counts.reduce((a, b) => a + b, 0);
  expect(naming.sort((a, b) => times(b) - times(a))[0][0]).toBe('Exodus 3:6');
});
