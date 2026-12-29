import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Color } from '@torahmap/utils';
import { NONE } from '../../../src/overlays/heatmap';
import { liturgyOverlay as overlay, type LiturgyData } from '../../../src/overlays/liturgy';
import { closePopover } from '../../../src/popover';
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

describe('a day with an animated service', () => {
  const place = (verse: string) => ({
    verses: [verse],
    at: 0,
    marked: [],
  });
  const animated: LiturgyData = {
    verses: {
      days: ['weekday', 'shabbat'],
      quoted: {
        'Exodus 3:6': [
          [0, 1, 'shacharit.7'],
          [1, 2, 'friday-night.2'],
        ],
        'I Samuel 2:1': [[1, 1, 'minha.1']],
      },
    },
    'shabbat-morning': {
      parts: ['Part'],
      text: [{ section: '', words: [], ends: [] }],
      lines: [{ part: 0, text: 0, places: [place('Psalms.1.1'), place('Exodus.3.6')] }],
    },
  };
  const release = vi.fn();
  const hold = vi.fn(() => release);

  /** The links of `verse`'s popup line, on the page. */
  function links(verse: typeof often, from = animated): HTMLAnchorElement[] {
    const actions = { fitTo: vi.fn(), change: vi.fn(), holdPopup: hold };
    const line = overlay.renderSidebarInfo!(verse, true, undefined, from, actions)!;
    document.body.replaceChildren(line);
    return [...line.querySelectorAll('a')];
  }
  const choices = () =>
    [...document.querySelectorAll<HTMLAnchorElement>('.popover a')].map(
      (a) => new URL(a.getAttribute('href')!, 'https://example.org'),
    );
  const click = (link: HTMLElement, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    link.dispatchEvent(event);
    return event;
  };

  afterEach(() => {
    closePopover();
    vi.clearAllMocks();
  });

  it('opens a menu of the liturgy map and the animation, each at the verse', () => {
    const [, shabbat] = links(often);
    expect(click(shabbat).defaultPrevented).toBe(true);
    const [map, animation] = choices();
    expect(map.pathname).toBe('/liturgy/');
    expect(map.searchParams.get('at')).toBe('friday-night.2');
    expect(animation.pathname).toBe('/siddur/');
    expect(animation.searchParams.get('at')).toBe('1');
  });

  it('tags the day, and no other', () => {
    const tagged = links(often).map((link) => link.querySelector('.siddur-icon') !== null);
    expect(tagged).toEqual([false, true]);
  });

  it('holds the popup while the menu is open', () => {
    const [, shabbat] = links(often);
    click(shabbat);
    expect(hold).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
    closePopover();
    expect(release).toHaveBeenCalledOnce();
  });

  it('closes the menu once a page is chosen', () => {
    click(links(often)[1]);
    const choice = document.querySelector<HTMLElement>('.popover a')!;
    // Else the test's window follows the link.
    choice.addEventListener('click', (e) => e.preventDefault());
    click(choice);
    expect(document.querySelector('.popover')).toBeNull();
  });

  it('leaves a click for a new tab to the browser', () => {
    const [, shabbat] = links(often);
    shabbat.parentElement!.addEventListener('click', (e) => {
      expect(e.defaultPrevented).toBe(false);
      e.preventDefault();
    });
    click(shabbat, { metaKey: true });
    expect(document.querySelector('.popover')).toBeNull();
    expect.assertions(2);
  });

  it('is a plain link where there is no choice', () => {
    const { 'shabbat-morning': _, ...withoutFile } = animated;
    const plain = [links(often)[0], links(seldom)[0], links(often, withoutFile)[1]];
    for (const link of plain) {
      expect(link.hasAttribute('aria-haspopup')).toBe(false);
      expect(link.getAttribute('href')).toContain('/liturgy/');
    }
  });
});
