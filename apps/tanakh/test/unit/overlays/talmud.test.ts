import { describe, expect, it } from 'vitest';
import type { Color } from '@torahmap/utils';
import { NONE } from '../../../src/overlays/heatmap';
import { talmudOverlay as overlay, type TalmudData } from '../../../src/overlays/talmud';
import type { TanakhLayout } from '../../../src/types';
import { assertNamedEnds, assertValidColor } from '../../helpers/assertions';
import { createVerse } from '../../helpers/fixtures';
import { hostOverlay } from '../../helpers/overlayHost';

const often = createVerse({ book: 'Leviticus', chapter: 19, verse: 18 });
const once = createVerse({ book: 'I Samuel', chapter: 2, verse: 1 });
const never = createVerse({ book: 'Leviticus', chapter: 19, verse: 19 });

const data: TalmudData = {
  verses: {
    tractates: ['Berakhot', 'Yoma', 'Bava Kamma'],
    cited: {
      'Leviticus.19.18': { 1: ['23a.1', '23a.2'], 2: ['50b.8'] },
      'I.Samuel.2.1': { 0: ['10a.4'] },
    },
  },
};
const host = hostOverlay(overlay, data);
const colorOf = (verse: TanakhLayout) => host.getItemColor(verse) as Color;

const draw = (
  hovered: TanakhLayout | null,
  pinned: TanakhLayout | null,
  panel = document.createElement('div'),
) => {
  overlay.renderFocus!(panel, hovered, pinned, undefined, data, () => {});
  return panel;
};
const linked = (panel: HTMLElement) =>
  [...panel.querySelectorAll('a')].map((a) => {
    const { pathname, searchParams } = new URL(a.getAttribute('href')!, 'https://example.org');
    return [a.textContent, pathname, searchParams.get('at')];
  });

describe('the Babylonian Talmud overlay', () => {
  it('colors a verse by its passages in every tractate, and one never cited apart', () => {
    for (const verse of [often, once]) assertValidColor(colorOf(verse));
    expect(colorOf(often)).not.toEqual(colorOf(once));
    expect(colorOf(never)).toEqual(NONE);
    expect(host.getHoverInfo(often)).toContain('3');
    expect(host.getHoverInfo(never)).toBeTruthy();
  });

  it('lists each tractate once, with a link to each passage on the Talmud map', () => {
    const panel = draw(null, often);
    const names = [...panel.querySelectorAll('.citation-place')].map((e) => e.textContent);
    expect(names).toEqual(['Yoma', 'Bava Kamma']);
    expect(linked(panel)).toEqual([
      ['23a:1', '/talmud/', 'Yoma.23a.1'],
      ['23a:2', '/talmud/', 'Yoma.23a.2'],
      ['50b:8', '/talmud/', 'Bava.Kamma.50b.8'],
    ]);
  });

  it('lists the hovered verse, or the pinned one where the hovered has no passage', () => {
    expect(linked(draw(once, often))).toHaveLength(1);
    expect(linked(draw(never, often))).toHaveLength(3);
    expect(draw(never, null).childElementCount).toBe(0);
  });

  it('keeps a list in place while its verse stays the same', () => {
    const panel = draw(null, often);
    const list = panel.firstChild;
    expect(draw(never, often, panel).firstChild).toBe(list);
    expect(draw(once, often, panel).firstChild).not.toBe(list);
  });

  it('draws its legend up to the most cited verse, and none before the data is in', () => {
    const container = document.createElement('div');
    host.renderLegend(container);
    expect([...container.querySelectorAll('.tick')].at(-1)?.textContent).toBe('3');
    overlay.renderLegend!(container, undefined, null);
    expect(container.innerHTML).toBe('');
    assertNamedEnds(host.summary());
  });
});
