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
    quoted: {
      'Exodus 3:6': [
        [0, 3, 'shacharit.7'],
        [1, 13, 'maariv.2'],
      ],
      'I Samuel 2:1': [
        [0, 1, 'minha.1'],
        [1, 1, 'minha.1'],
      ],
      'Leviticus 8:34': [[1, 1, 'musaf.948']],
    },
  },
};
const host = hostOverlay(overlay, data);
const colorOf = (verse: typeof often) => host.getItemColor(verse) as Color;
const popupLine = (verse: typeof often) =>
  overlay.renderSidebarInfo!(verse, true, undefined, data)!;

describe('the Liturgy overlay', () => {
  it('colors a verse by its times over all the days, and one never quoted apart', () => {
    for (const verse of [often, seldom, once]) assertValidColor(colorOf(verse));
    expect(new Set([often, seldom, once, never].map((v) => colorOf(v).join())).size).toBe(4);
    expect(colorOf(never)).toEqual(NONE);
  });

  it('says how many times, and on which days', () => {
    const info = popupLine(often).textContent;
    expect(info).toMatch(/16.*Weekday\s3.*Yom Kippur\s13/);
  });

  it('names only the days that quote the verse', () => {
    const info = popupLine(once).textContent;
    expect(info).toContain('Yom Kippur');
    expect(info).not.toContain('Weekday');
  });

  it('links each day to the first sentence there that quotes the verse, under Sources', () => {
    const links = [...popupLine(often).querySelectorAll('a')].map((a) => {
      const { pathname, searchParams } = new URL(a.getAttribute('href')!, 'https://example.org');
      const { zoom, ...view } = Object.fromEntries(searchParams);
      expect(Number(zoom)).toBeGreaterThan(1);
      return [a.textContent, pathname, view];
    });
    expect(links).toEqual([
      ['Weekday', '/liturgy/', { day: 'weekday', at: 'shacharit.7', overlay: 'sources' }],
      ['Yom Kippur', '/liturgy/', { day: 'yom-kippur', at: 'maariv.2', overlay: 'sources' }],
    ]);
    expect(popupLine(never).querySelector('a')).toBeNull();
  });

  it('says something of a verse never quoted, naming no day', () => {
    const info = popupLine(never).textContent;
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
