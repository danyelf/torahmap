import { describe, expect, it } from 'vitest';
import { pointAlong, type Pointer, squareCenter } from '@torahmap/engine';
import type { ActRef } from '../src/data.ts';
import type { ActItem } from '../src/layout.ts';
import { amendmentOverlay } from '../src/overlays/amendment.ts';
import {
  referencesOverlay,
  CITES,
  CITED_BY,
  FOCUS,
  QUIET,
  type ReferenceSettings,
} from '../src/overlays/references.ts';

const item = (id: string, over: Partial<ActItem> = {}): ActItem => ({
  id,
  x: 0,
  y: 0,
  size: 6,
  layer: 'article',
  origin: 'B',
  lead: false,
  chapter: 'I',
  ...over,
});

describe('the amendment overlay', () => {
  it('colors text inserted and replaced in 2026 differently from the rest', () => {
    const color = (origin: ActItem['origin']) =>
      amendmentOverlay.pictureFor({
        items: [item('1', { origin })],
        settings: undefined as never,
        data: undefined as never,
        focus: { hovered: null, pinned: null },
      }).colors[0];
    expect(color('M1 inserted')).not.toEqual(color('B'));
    expect(color('M1 replaced')).not.toEqual(color('B'));
    expect(color('M1 replaced')).not.toEqual(color('M1 inserted'));
  });

  it('draws a list’s lead-in darker than its points', () => {
    const color = (lead: boolean) =>
      amendmentOverlay.pictureFor({
        items: [item('1', { lead })],
        settings: undefined as never,
        data: undefined as never,
        focus: { hovered: null, pinned: null },
      }).colors[0];
    expect(color(true)).not.toEqual(color(false));
  });
});

describe('the what-points-here overlay', () => {
  // Article 6 cites 5(1) and Annex III; 9(2) and 40 cite Article 6; 6(1) cites 6(2) inside itself.
  const refs: ActRef[] = [
    ['6(1)', '5(1)'],
    ['6(2)', 'Annex III'],
    ['9(2)', '6(1)'],
    ['40', '6'],
    ['6(1)', '6(2)'],
  ];
  const colors = (squares: ActItem[], article = '6') =>
    referencesOverlay.pictureFor({
      items: squares,
      settings: { article },
      data: { refs, texts: null },
      focus: { hovered: null, pinned: null },
    }).colors;

  it('marks the article itself', () => {
    expect(colors([item('6(2)')])[0]).toEqual(FOCUS);
  });

  it('marks what the article cites, down to the paragraph and point', () => {
    expect(colors([item('5(1)'), item('5(1)(a)'), item('5(2)')])).toEqual([CITES, CITES, QUIET]);
  });

  it('marks a whole annex the article cites, and no other', () => {
    const annex = (n: string) => item(`Annex.${n}.1.1`, { layer: 'annex' });
    expect(colors([annex('III'), annex('IV')])).toEqual([CITES, QUIET]);
  });

  it('marks what cites the article', () => {
    expect(colors([item('9(2)'), item('9(3)')])).toEqual([CITED_BY, QUIET]);
    expect(colors([item('40')])[0]).toEqual(CITED_BY);
  });

  it('colors no recital', () => {
    expect(colors([item('Recital.3', { layer: 'recital' })])[0]).toEqual(QUIET);
  });

  it('reads its article from a link and writes it back', () => {
    expect(referencesOverlay.settingsFromUrl!({ article: '9' })).toEqual({ article: '9' });
    expect(referencesOverlay.settingsToUrl!({ article: '9' })).toEqual({ article: '9' });
    expect(referencesOverlay.settingsToUrl!({ article: '' })).toEqual({});
  });

  describe('with no article in the link', () => {
    const intro = referencesOverlay.settingsFromUrl!({});
    const hovered = (settings: ReferenceSettings) =>
      referencesOverlay.settingsOnHover!(item('9(3)'), settings, { refs, texts: null });

    it('shows an article, which it leaves out of the link', () => {
      expect(intro.article).not.toBe('');
      expect(referencesOverlay.settingsToUrl!(intro)).toEqual({});
    });

    it('shows none once the pointer rests on a square', () => {
      expect(hovered(intro).article).toBe('');
    });

    it('keeps a linked article when the pointer rests on a square', () => {
      const linked = referencesOverlay.settingsFromUrl!({ article: '9' });
      expect(hovered(linked)).toBe(linked);
    });
  });

  describe('while the pointer is on a square', () => {
    const hover = (squares: ActItem[], on: ActItem, article = '') =>
      referencesOverlay.pictureFor({
        items: squares,
        settings: { article },
        data: { refs, texts: null },
        focus: { hovered: on, pinned: null },
      }).colors;

    it('shows the references of the article the square is in', () => {
      const shown = hover([item('9(1)'), item('6(1)'), item('6(2)')], item('9(3)'));
      expect(shown).toEqual([FOCUS, CITES, QUIET]);
    });

    it('shows them over the article in the link', () => {
      expect(hover([item('5(1)')], item('9(3)'), '6')).toEqual([QUIET]);
    });

    it('shows what cites an annex the pointer is on', () => {
      const annex = item('Annex.III.1.1', { layer: 'annex' });
      expect(hover([annex, item('6(2)'), item('6(1)')], annex)).toEqual([FOCUS, CITED_BY, QUIET]);
    });

    it('leaves the map as it was on a recital', () => {
      const squares = [item('6(1)'), item('40')];
      const recital = item('Recital.3', { layer: 'recital' });
      expect(hover(squares, recital, '6')).toEqual(colors(squares, '6'));
    });

    it('changes the map only when the pointer moves to another article', () => {
      const changes = (a: ActItem | null, b: ActItem | null) =>
        referencesOverlay.hoverChangesPicture!(a, b, { article: '' }, { refs, texts: null });
      const recital = item('Recital.3', { layer: 'recital' });
      expect(changes(item('6(1)'), item('6(2)'))).toBe(false);
      expect(changes(item('6(1)'), item('9(2)'))).toBe(true);
      expect(changes(item('6(1)'), null)).toBe(true);
      expect(changes(recital, null)).toBe(false);
    });
  });

  describe('its lines', () => {
    const squares = ['5(1)', '6(1)', '6(2)', '9(2)', '40', 'Annex.III.1.1', 'Annex.III.1.2'].map(
      (id, i) => item(id, { x: 10 * i, layer: id.startsWith('Annex') ? 'annex' : 'article' }),
    );
    const center = (id: string) => squareCenter(squares.find((s) => s.id === id)!);
    const pointers = referencesOverlay.pointersFor!({
      items: squares,
      settings: { article: '6' },
      data: { refs, texts: null },
    });
    const grown = (article: string, hovered: ActItem | null = null) =>
      referencesOverlay.grownPointersFor!({
        items: squares,
        settings: { article },
        data: { refs, texts: null },
        focus: { hovered, pinned: null },
      }).map(({ index }) => pointers[index]);
    const ends = (shown: Pointer[]) => shown.map((p) => [p.from, p.to, p.color]);

    it('show none at rest', () => {
      expect(pointers.every((p) => p.length === undefined)).toBe(true);
    });

    it('run from each square that cites to the square it cites, to and from the article only', () => {
      expect(ends(grown('6'))).toEqual(
        expect.arrayContaining([
          [center('6(1)'), center('5(1)'), CITES],
          [center('6(2)'), center('Annex.III.1.1'), CITES],
          [center('9(2)'), center('6(1)'), CITED_BY],
          [center('40'), center('6(1)'), CITED_BY],
        ]),
      );
      expect(grown('6')).toHaveLength(4);
    });

    it('end at the first square of a whole article or annex', () => {
      expect(ends(grown('Annex III'))).toEqual([
        [center('6(2)'), center('Annex.III.1.1'), CITED_BY],
      ]);
    });

    it('follow the article under the pointer', () => {
      expect(ends(grown('6', item('9(3)')))).toEqual([[center('9(2)'), center('6(1)'), CITES]]);
    });

    it('follow the pinned article over the one under the pointer', () => {
      const pinned = referencesOverlay.grownPointersFor!({
        items: squares,
        settings: { article: '6' },
        data: { refs, texts: null },
        focus: { hovered: item('6(1)'), pinned: item('9(3)') },
      }).map(({ index }) => pointers[index]);
      expect(ends(pinned)).toEqual([[center('9(2)'), center('6(1)'), CITES]]);
    });

    it('end in an arrowhead only on lines into the article', () => {
      const shown = grown('6');
      expect(shown.filter((p) => p.arrowAtEnd).map((p) => p.color)).toEqual([CITED_BY, CITED_BY]);
    });

    it('stop lines into the article short of it, and fade lines out of it in', () => {
      const shown = grown('6');
      expect(shown.filter((p) => p.color === CITED_BY).every((p) => p.stopsShort)).toBe(true);
      expect(shown.filter((p) => p.color === CITES).every((p) => p.fadesIn)).toBe(true);
    });

    it('stop lines into the article measured from where they enter its box', () => {
      const into = grown('6').filter((p) => p.color === CITED_BY);
      // Article 6's box: 6(1) and 6(2) side by side.
      const inBox = ({ x, y }: { x: number; y: number }) => x >= 10 && x <= 24 && y >= 0 && y <= 4;
      for (const p of into) {
        expect(inBox(pointAlong(p, p.entersEndAt! - 0.01))).toBe(false);
        expect(inBox(pointAlong(p, p.entersEndAt! + 0.01))).toBe(true);
      }
    });

    it('join two rows of one article that cite each other with an arc on its left', () => {
      const rows = [
        item('9(1)', { x: 20 }),
        item('9(2)', { x: 20, y: 6 }),
        item('9(3)', { x: 20, y: 12 }),
      ];
      const data = {
        refs: [
          ['9(3)', '9(1)'],
          ['9(3)', '9(2)'],
          ['9(2)', '9(1)'],
        ] as ActRef[],
        texts: null,
      };
      const all = referencesOverlay.pointersFor!({ items: rows, settings: { article: '9' }, data });
      const arcs = referencesOverlay.grownPointersFor!({
        items: rows,
        settings: { article: '9' },
        data,
        focus: { hovered: null, pinned: null },
      }).map(({ index }) => all[index]);
      const y = (id: string) => squareCenter(rows.find((r) => r.id === id)!).y;
      expect(arcs.map((p) => [p.from.y, p.to.y])).toEqual([
        [y('9(3)'), y('9(1)')],
        [y('9(3)'), y('9(2)')],
        [y('9(2)'), y('9(1)')],
      ]);
      expect(arcs.every((p) => p.from.x < 20 && p.to.x < 20 && p.color === FOCUS)).toBe(true);
      expect(arcs.every((p) => p.arrowAtEnd)).toBe(true);
      expect(arcs.every((p) => pointAlong(p, 0.5).x < p.from.x)).toBe(true);
    });

    it('draw the same curve from either end', () => {
      const [there] = grown('9');
      const back = grown('6').find((p) => p.from.x === there.from.x)!;
      expect([back.to, back.bow]).toEqual([there.to, there.bow]);
    });
  });

  describe('its panel', () => {
    const texts = {
      '9(2)': 'As referred to in Article 6(1).',
      'Annex.III.2': 'Critical infrastructure.',
      'Annex.III.1': 'Biometrics.',
    };
    const panel = (pinned: ActItem | null, article = '6') => {
      const container = document.createElement('div');
      const travelled: string[] = [];
      referencesOverlay.renderFocus!(container, null, pinned, { article }, { refs, texts }, (id) =>
        travelled.push(id),
      );
      const lists = [...container.querySelectorAll('.place-list')].map((list) => [
        ...list.querySelectorAll<HTMLButtonElement>('button'),
      ]);
      return { lists, travelled };
    };
    const places = (lists: HTMLButtonElement[][]) =>
      lists.map((rows) => rows.map((row) => row.dataset.place));

    it('lists what the article cites, a whole annex at its first square, then what cites it', () => {
      expect(places(panel(null).lists)).toEqual([
        ['5(1)', 'Annex.III.1'],
        ['9(2)', '40'],
      ]);
    });

    it('quotes each square’s text', () => {
      expect(panel(null).lists[1][0].textContent).toContain('As referred to in Article 6(1).');
    });

    it('goes to a square when its row is clicked', () => {
      const { lists, travelled } = panel(null);
      lists[1][1].click();
      expect(travelled).toEqual(['40']);
    });

    it('lists only what cites the pinned article when it cites nothing', () => {
      expect(places(panel(item('5(1)')).lists)).toEqual([['6(1)']]);
    });
  });

  it('marks nothing with no article in the link and nothing under the pointer', () => {
    const squares = [item('6(1)'), item('5(1)'), item('Annex.III.2', { layer: 'annex' })];
    expect(colors(squares, '')).toEqual([QUIET, QUIET, QUIET]);
  });
});
