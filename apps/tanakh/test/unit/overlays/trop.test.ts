import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerAllOverlays, getOverlay } from '../../../src/overlays/index';
import {
  tropOverlay,
  highlightTropInText,
  RARE_MATCH_COLOR,
  NO_MATCH_COLOR,
  type TropSettings,
} from '../../../src/overlays/trop';
import { colorToCss, type Color } from '@torahmap/utils';
import { hostOverlay } from '../../helpers/overlayHost';
import { createVerse, SAMPLE_TROP_MARKS } from '../../helpers/fixtures';
import { assertValidColor } from '../../helpers/assertions';
import type { TanakhLayout } from '../../../src/types';
import type { VerseTexts } from '../../../src/verseTexts';
import { RARITY_THRESHOLDS } from '../../../src/overlays/trop/marks';

registerAllOverlays();

describe('Trop Overlay', () => {
  let testVerseTexts: VerseTexts;
  let testVerses: TanakhLayout[];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    testVerseTexts = {
      'Genesis': {
        '1': {
          '1': {
            he: 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים', // Contains tipcha (0596) and etnachta (0591)
            en: 'In the beginning God created',
          },
          '2': {
            he: 'וְהָאָ֗רֶץ הָיְתָ֥ה תֹ֙הוּ֙', // Contains different trop marks
            en: 'And the earth was',
          },
          '3': {
            he: 'וַיֹּ֥אמֶר אֱלֹהִ֖ים', // Another verse with trop
            en: 'And God said',
          },
        },
        '2': {
          '1': {
            he: 'וַיְכֻלּ֛וּ הַשָּׁמַ֥יִם', // Different trop marks
            en: 'Thus were finished',
          },
        },
      },
      'Exodus': {
        '1': {
          '1': {
            he: 'וְאֵ֗לֶּה שְׁמוֹת֙', // Contains trop
            en: 'Now these are the names',
          },
          '2': {
            he: 'רְאוּבֵ֣ן שִׁמְע֔וֹן', // Contains trop
            en: 'Reuben, Simeon',
          },
        },
      },
      'Psalms': {
        '1': {
          '1': {
            he: 'אַ֥שְֽׁרֵי־הָאִ֗ישׁ', // Contains trop
            en: 'Happy is the man',
          },
        },
      },
    };

    testVerses = [
      createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 3 }),
      createVerse({ book: 'Genesis', chapter: 2, verse: 1 }),
      createVerse({ book: 'Exodus', chapter: 1, verse: 1 }),
      createVerse({ book: 'Exodus', chapter: 1, verse: 2 }),
      createVerse({ book: 'Psalms', chapter: 1, verse: 1 }),
    ];
  });

  function makeHost() {
    return hostOverlay(tropOverlay, { texts: testVerseTexts });
  }

  /**
   * A host showing a mark common enough to be drawn as a strip; the shared
   * fixture's marks are all rare, which is the two-swatch legend.
   */
  function hostShowingCommonMark() {
    const chapter: Record<string, { he: string; en: string }> = {};
    for (let verse = 1; verse <= RARITY_THRESHOLDS.UNCOMMON + 1; verse++) {
      chapter[String(verse)] = { he: 'בְּרֵאשִׁ֑ית', en: 'In the beginning' };
    }
    const host = hostOverlay(tropOverlay, { texts: { 'Genesis': { '1': chapter } } });
    host.restore({ trop: 'etnachta' });
    return host;
  }

  /** The colors of verses carrying a common mark once, twice, three, four and nine times. */
  function countColors(host: ReturnType<typeof makeHost>) {
    const counts = [1, 2, 3, 4, 9];
    const he = (count: number) => 'ב\u0591'.repeat(count);
    const chapter: Record<string, { he: string; en: string }> = {};
    counts.forEach((count, i) => (chapter[String(i + 1)] = { he: he(count), en: '' }));
    chapter['10'] = { he: he(RARITY_THRESHOLDS.RARE), en: '' };
    host.setData({ texts: { 'Genesis': { '1': chapter } } });
    host.restore({ trop: 'etnachta' });
    return counts.map((_, i) =>
      host.getItemColor(createVerse({ chapter: 1, verse: i + 1 })),
    ) as Color[];
  }

  /** Click the first button in a freshly drawn set of controls; returns the host and button. */
  function selectFirstMark(host: ReturnType<typeof makeHost>) {
    const container = host.renderControls();
    const button = container.querySelector('.trop-grid button') as HTMLButtonElement;
    button.click();
    return { container, button };
  }

  describe('Overlay Interface', () => {
    it('has correct id and name', () => {
      const overlay = getOverlay('trop')!;
      expect(overlay.id).toBe('trop');
      expect(overlay.name).toBe('Trop');
    });
  });

  describe('Initialization', () => {
    it('starts with no mark selected', () => {
      const host = makeHost();
      expect(host.settings.mark).toBeNull();
    });

    it('returns null color when no mark selected', () => {
      const host = makeHost();
      const color = host.getItemColor(testVerses[0]);
      expect(color).toBeNull();
    });
  });

  describe('Trop Mark Selection UI', () => {
    it('renders trop selector buttons', () => {
      const host = makeHost();
      const container = host.renderControls();

      const chart = container.querySelector('.trop-chart');
      expect(chart).not.toBeNull();

      const buttons = chart?.querySelectorAll('.trop-grid button');
      expect(buttons).not.toBeNull();
      expect(buttons!.length).toBeGreaterThan(0);
    });

    it('selects a mark on click', () => {
      const host = makeHost();
      const onChange = vi.fn();
      host.onChange(onChange);

      const { button } = selectFirstMark(host);

      expect(button.classList.contains('selected')).toBe(true);
      expect(host.settings.mark).not.toBeNull();
      expect(onChange).toHaveBeenCalled();
    });

    it('deselects a mark on second click', () => {
      const host = makeHost();
      const { container, button } = selectFirstMark(host);
      expect(button.classList.contains('selected')).toBe(true);

      // The button clicked is the same element after the change is applied:
      // renderControls updates the existing chart in place, it does not rebuild it.
      expect(container.querySelector('.trop-grid button')).toBe(button);

      button.click();
      expect(button.classList.contains('selected')).toBe(false);
      expect(host.settings.mark).toBeNull();
    });

    it('switches selection when clicking a different mark, without rebuilding the chart', () => {
      const host = makeHost();
      const container = host.renderControls();

      const buttons = container.querySelectorAll('.trop-grid button');
      expect(buttons.length).toBeGreaterThanOrEqual(2);
      const [button1, button2] = Array.from(buttons) as HTMLButtonElement[];

      button1.click();
      expect(button1.classList.contains('selected')).toBe(true);
      expect(button2.classList.contains('selected')).toBe(false);

      button2.click();
      expect(button1.classList.contains('selected')).toBe(false);
      expect(button2.classList.contains('selected')).toBe(true);

      // Still the same DOM elements: the controls updated in place.
      const buttonsAfter = container.querySelectorAll('.trop-grid button');
      expect(buttonsAfter[0]).toBe(button1);
      expect(buttonsAfter[1]).toBe(button2);
    });

    describe('previewing a mark by hovering', () => {
      const colors = (host: ReturnType<typeof makeHost>) =>
        testVerses.map((v) => host.getItemColor(v));

      /** The map's colors with `button` clicked, from a host of its own. */
      function colorsClicked(index: number) {
        const host = makeHost();
        (
          host.renderControls().querySelectorAll('.trop-grid button')[index] as HTMLButtonElement
        ).click();
        return colors(host);
      }

      it('colors the map for a hovered mark without selecting it', () => {
        const host = makeHost();
        const button = host
          .renderControls()
          .querySelector('.trop-grid button') as HTMLButtonElement;

        button.dispatchEvent(new MouseEvent('mouseenter'));

        expect(colors(host)).toEqual(colorsClicked(0));
        expect(host.settings.mark).toBeNull();
        expect(button.classList.contains('selected')).toBe(false);
        expect(host.toUrl()).toEqual({});
      });

      it('returns to no coloring on leaving when nothing is clicked', () => {
        const host = makeHost();
        const button = host
          .renderControls()
          .querySelector('.trop-grid button') as HTMLButtonElement;

        button.dispatchEvent(new MouseEvent('mouseenter'));
        button.dispatchEvent(new MouseEvent('mouseleave'));
        vi.runAllTimers();

        expect(colors(host).every((c) => c === null)).toBe(true);
      });

      it('returns to the clicked mark on leaving another', () => {
        const host = makeHost();
        const [first, second] = Array.from(
          host.renderControls().querySelectorAll('.trop-grid button'),
        ) as HTMLButtonElement[];
        first.click();

        second.dispatchEvent(new MouseEvent('mouseenter'));
        expect(colors(host)).toEqual(colorsClicked(1));
        expect(host.toUrl()).toEqual({ trop: first.dataset.slug });

        second.dispatchEvent(new MouseEvent('mouseleave'));
        vi.runAllTimers();
        expect(colors(host)).toEqual(colorsClicked(0));
      });

      it('goes straight from one hovered mark to the next, never through no mark', () => {
        const host = makeHost();
        const [first, second] = Array.from(
          host.renderControls().querySelectorAll('.trop-grid button'),
        ) as HTMLButtonElement[];

        first.dispatchEvent(new MouseEvent('mouseenter'));
        first.dispatchEvent(new MouseEvent('mouseleave'));
        expect(colors(host)).toEqual(colorsClicked(0));

        second.dispatchEvent(new MouseEvent('mouseenter'));
        vi.runAllTimers();
        expect(colors(host)).toEqual(colorsClicked(1));
      });

      it('names the hovered mark in the legend', () => {
        const host = makeHost();
        const button = host
          .renderControls()
          .querySelector('.trop-grid button') as HTMLButtonElement;
        button.dispatchEvent(new MouseEvent('mouseenter'));

        const legend = document.createElement('div');
        host.renderLegend(legend);
        expect(legend.textContent).not.toContain('Select a trop mark');
      });

      it('is not restored from a link', () => {
        const host = makeHost();
        (
          host.renderControls().querySelector('.trop-grid button') as HTMLButtonElement
        ).dispatchEvent(new MouseEvent('mouseenter'));
        host.restore({});
        expect(colors(host).every((c) => c === null)).toBe(true);
      });
    });

    it('shows the selection a link named when the controls are first drawn', () => {
      const first = makeHost();
      const chosen =
        selectFirstMark(first).container.querySelector<HTMLButtonElement>('.trop-grid button')!
          .dataset.slug!;

      const second = makeHost();
      second.restore({ trop: chosen });
      const container = second.renderControls();

      const selected = container.querySelector(
        '.trop-grid button.selected',
      ) as HTMLButtonElement | null;
      expect(selected).not.toBeNull();
      expect(selected!.dataset.slug).toBe(chosen);
    });
  });

  describe('Rarity-Based Coloring', () => {
    describe('Rare Marks', () => {
      it('colors a verse holding a rare mark with the match color', () => {
        const host = makeHost();
        const container = host.renderControls();
        const rareButton =
          container.querySelector<HTMLButtonElement>('[data-slug="tipcha"]') ?? undefined;
        expect(rareButton).toBeDefined();
        rareButton!.click();

        const colors = testVerses.map((v) => host.getItemColor(v));
        expect(colors).toContainEqual(RARE_MATCH_COLOR);
      });

      it('returns dim gray for a verse without the rare mark', () => {
        const host = makeHost();
        const container = host.renderControls();
        const rareButton =
          container.querySelector<HTMLButtonElement>('[data-slug="tipcha"]') ?? undefined;
        expect(rareButton).toBeDefined();
        rareButton!.click();

        const colors = testVerses.map((v) => host.getItemColor(v));
        expect(colors).toContainEqual(NO_MATCH_COLOR);
      });

      it('uses binary coloring for rare marks', () => {
        const host = makeHost();
        const container = host.renderControls();
        const rareButton =
          container.querySelector<HTMLButtonElement>('[data-slug="tipcha"]') ?? undefined;
        expect(rareButton).toBeDefined();
        rareButton!.click();

        const colors = testVerses.map(
          (v) => host.getItemColor(v) as [number, number, number] | null,
        );
        const uniqueColors = new Set(
          colors.filter((c) => c !== null).map((c) => JSON.stringify(c)),
        );
        expect(uniqueColors.size).toBeLessThanOrEqual(2);
      });
    });
  });

  describe('Verse Filtering', () => {
    it('returns null color when no mark selected', () => {
      const host = makeHost();
      expect(host.getItemColor(testVerses[0])).toBeNull();
    });

    it('returns a color for every verse once a mark is selected', () => {
      const host = makeHost();
      selectFirstMark(host);

      testVerses.forEach((verse) => {
        const color = host.getItemColor(verse) as [number, number, number] | null;
        expect(color).not.toBeNull();
        assertValidColor(color!);
      });
    });

    it('returns consistent colors for the same verse', () => {
      const host = makeHost();
      selectFirstMark(host);

      const verse = testVerses[0];
      expect(host.getItemColor(verse)).toEqual(host.getItemColor(verse));
    });

    it('pictureFor gives a verse the same color alone as in a batch', () => {
      const host = makeHost();
      selectFirstMark(host);

      const inBatch = tropOverlay.pictureFor({
        items: testVerses,
        settings: host.settings,
        data: host.data,
        focus: { hovered: null, pinned: null },
      }).colors;
      const alone = testVerses.map((v) => host.getItemColor(v));
      expect(inBatch).toEqual(alone);
    });

    it('pictureFor does not read or write the settings a host holds', () => {
      const host = makeHost();
      selectFirstMark(host);
      const held = host.settings;
      const urlBefore = host.toUrl();

      const otherSettings: TropSettings = { tab: 'prose', mark: null, preview: null };
      tropOverlay.pictureFor({
        items: testVerses,
        settings: otherSettings,
        data: host.data,
        focus: { hovered: null, pinned: null },
      }).colors;

      expect(host.settings).toBe(held);
      expect(host.toUrl()).toEqual(urlBefore);
    });
  });

  describe('Render Legend', () => {
    it('shows a selection prompt when no mark is selected', () => {
      const host = makeHost();
      const container = document.createElement('div');
      host.renderLegend(container);
      expect(container.innerHTML).toContain('Select a trop mark');
    });

    it('shows the binary legend for a rare mark', () => {
      const host = makeHost();
      const controls = host.renderControls();
      const rareButton =
        controls.querySelector<HTMLButtonElement>('[data-slug="tipcha"]') ?? undefined;
      expect(rareButton).toBeDefined();
      rareButton!.click();

      const container = document.createElement('div');
      host.renderLegend(container);

      const swatches = [...container.querySelectorAll<HTMLElement>('.legend-row .swatch')];
      expect(swatches.map((swatch) => swatch.style.background)).toEqual([
        colorToCss(RARE_MATCH_COLOR),
        colorToCss(NO_MATCH_COLOR),
      ]);
    });

    it('draws one square for each step of the count, in the colors the map uses', () => {
      const host = hostShowingCommonMark();

      const container = document.createElement('div');
      host.renderLegend(container);

      const steps = [...container.querySelectorAll<HTMLElement>('.trop-step')];
      expect(steps.map((step) => step.textContent)).toEqual(['1', '2', '3', '4+']);
      const drawn = steps.map((step) => step.querySelector('i')!.style.background);
      expect(new Set(drawn).size).toBe(4);
      const onMap = countColors(host);
      expect(drawn).toEqual(onMap.slice(0, 4).map(colorToCss));
      expect(onMap[4]).toEqual(onMap[3]);
    });
  });

  describe('Legend card', () => {
    it('shows the count steps of a common mark, labeled', () => {
      const { swatches, strip } = hostShowingCommonMark().summary();
      const shown = swatches?.flat().filter((s) => s.showName);
      expect(shown?.map((s) => s.name)).toEqual(['1', '2', '3', '4+']);
      expect(strip).toBeUndefined();
    });

    it('shows a rare mark by the color of the verses that carry it, with no ends', () => {
      const host = makeHost();
      const rare = host.renderControls().querySelector<HTMLButtonElement>('[data-slug="tipcha"]')!;
      rare.click();
      const { swatches, strip } = host.summary();
      const colors = swatches?.flat().map((s) => s.color);
      expect(colors).toContain(colorToCss(RARE_MATCH_COLOR));
      expect(colors).not.toContain(colorToCss(NO_MATCH_COLOR));
      expect(strip).toBeUndefined();
    });
  });

  describe('Hover Info', () => {
    it('returns null when no mark is selected', () => {
      const host = makeHost();
      expect(host.getHoverInfo(testVerses[0])).toBeNull();
    });

    it('returns the mark and its count for a matching verse', () => {
      const host = makeHost();
      selectFirstMark(host);

      const verseInList = testVerses.find((v) => host.getHoverInfo(v) !== null);
      if (!verseInList) return;

      const info = host.getHoverInfo(verseInList);
      expect(info).not.toBeNull();
      expect(info).toContain('×');
    });

    it('returns null for a verse without the selected mark', () => {
      const host = makeHost();
      selectFirstMark(host);

      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      expect(host.getHoverInfo(verse)).toBeNull();
    });

    it('describes a verse only when it carries the mark a link names', () => {
      const host = makeHost();
      host.restore({ trop: 'tipcha' });

      expect(host.getHoverInfo(testVerses[0])).not.toBeNull(); // Genesis 1:1 has a tipcha
      expect(host.getHoverInfo(testVerses[1])).toBeNull(); // Genesis 1:2 has none
    });
  });

  describe('Settings and the URL', () => {
    it('reports no params when no mark is selected', () => {
      const host = makeHost();
      expect(host.toUrl()).toEqual({});
    });

    it('reports the mark slug once one is selected', () => {
      const host = makeHost();
      selectFirstMark(host);

      const params = host.toUrl();
      expect(params).toHaveProperty('trop');
      expect(typeof params.trop).toBe('string');
      expect(params.trop.length).toBeGreaterThan(0);
      expect(params.trop).toMatch(/^[a-z0-9-]+$/);
    });

    it('restores a mark named by a link', () => {
      const first = makeHost();
      const slug =
        selectFirstMark(first).container.querySelector<HTMLButtonElement>('.trop-grid button')!
          .dataset.slug!;

      const second = makeHost();
      second.restore({ trop: slug });

      expect(second.settings.mark).toBe(slug);
      expect(second.toUrl()).toEqual({ trop: slug });
    });

    it('holds no mark when a link names none', () => {
      const host = makeHost();
      host.restore({});
      expect(host.settings.mark).toBeNull();
    });

    it('colors nothing for a slug no mark answers to', () => {
      const host = makeHost();
      host.restore({ trop: 'not-a-real-mark' });

      testVerses.forEach((verse) => {
        expect(host.getItemColor(verse)).toBeNull();
      });
    });
  });

  describe('Edge Cases', () => {
    it('handles empty verse texts', () => {
      const host = hostOverlay(tropOverlay, { texts: {} });
      expect(() => host.renderControls()).not.toThrow();
    });

    it('handles a verse without text data', () => {
      const host = makeHost();
      selectFirstMark(host);

      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      const color = host.getItemColor(verse) as [number, number, number] | null;
      expect(color).not.toBeNull();
      assertValidColor(color!);
    });

    it('handles a verse with multiple occurrences of the same mark', () => {
      const host = makeHost();
      const container = host.renderControls();

      for (const button of Array.from(container.querySelectorAll('.trop-grid button'))) {
        (button as HTMLButtonElement).click();
        const withMultiple = testVerses.find((v) => {
          const info = host.getHoverInfo(v);
          return info && /×[2-9]/.test(info);
        });
        if (withMultiple) {
          const color = host.getItemColor(withMultiple) as [number, number, number] | null;
          expect(color).not.toBeNull();
          assertValidColor(color!);
          return;
        }
        (button as HTMLButtonElement).click(); // deselect before trying the next one
      }
    });
  });

  describe('Highlight Trop In Text', () => {
    it('highlights the mark in Hebrew text', () => {
      const hebrewText = 'בְּרֵאשִׁ֖ית';
      const tropUnicode = SAMPLE_TROP_MARKS.TIPCHA;

      const result = highlightTropInText(hebrewText, [tropUnicode]);

      expect(result).toContain('<mark');
      expect(result).toContain('trop-highlight');
      expect(result).toContain(tropUnicode);
    });

    it('wraps the base letter and the mark together', () => {
      const hebrewText = 'בְּרֵאשִׁ֖ית';
      const result = highlightTropInText(hebrewText, [SAMPLE_TROP_MARKS.TIPCHA]);
      const markCount = (result.match(/<mark/g) || []).length;
      expect(markCount).toBeGreaterThan(0);
    });

    it('leaves text without the mark unchanged', () => {
      const hebrewText = 'בראשית';
      const result = highlightTropInText(hebrewText, [SAMPLE_TROP_MARKS.TIPCHA]);
      expect(result).not.toContain('<mark');
      expect(result).toBe(hebrewText);
    });

    it('handles multiple occurrences of the same mark', () => {
      const hebrewText = 'בְּרֵאשִׁ֖ית וְהָאָ֖רֶץ'; // Two tipcha marks
      const result = highlightTropInText(hebrewText, [SAMPLE_TROP_MARKS.TIPCHA]);
      const markCount = (result.match(/<mark/g) || []).length;
      expect(markCount).toBeGreaterThanOrEqual(1);
    });

    it('handles empty text', () => {
      expect(highlightTropInText('', [SAMPLE_TROP_MARKS.TIPCHA])).toBe('');
    });

    it('preserves other marks', () => {
      const hebrewText = 'בְּרֵאשִׁ֖ית אֱלֹהִ֑ים'; // Contains tipcha and etnachta
      const result = highlightTropInText(hebrewText, [SAMPLE_TROP_MARKS.TIPCHA]);
      expect(result).toContain(SAMPLE_TROP_MARKS.ETNACHTA);
    });
  });

  describe('highlightItemText (the overlay member)', () => {
    it('marks the selected trop in Hebrew verse text', () => {
      const host = makeHost();
      const container = host.renderControls();
      const button = container.querySelector('[data-slug="tipcha"]') as HTMLButtonElement;
      const unicode = SAMPLE_TROP_MARKS.TIPCHA;
      button.click();

      const fragment = host.highlightItemText(createVerse(), `בְּרֵאשִׁ${unicode}ית`, 'he');
      const holder = document.createElement('div');
      holder.append(fragment);
      expect(holder.querySelector('mark')).not.toBeNull();
    });

    it('marks nothing when no trop is selected', () => {
      const host = makeHost();
      const fragment = host.highlightItemText(createVerse(), 'בְּרֵאשִׁ֖ית', 'he');
      const holder = document.createElement('div');
      holder.append(fragment);
      expect(holder.querySelector('mark')).toBeNull();
      expect(holder.textContent).toBe('בְּרֵאשִׁ֖ית');
    });

    it('marks nothing in English text even with a trop selected', () => {
      const host = makeHost();
      selectFirstMark(host);
      const fragment = host.highlightItemText(createVerse(), 'In the beginning', 'en');
      const holder = document.createElement('div');
      holder.append(fragment);
      expect(holder.querySelector('mark')).toBeNull();
    });
  });

  describe('data', () => {
    it('colors the same whether or not prebuild ran first', () => {
      const settings: TropSettings = { tab: 'prose', mark: 'tipcha', preview: null };
      const onDemand = tropOverlay.pictureFor({
        items: testVerses,
        settings,
        data: {
          texts: structuredClone(testVerseTexts),
        },
        focus: { hovered: null, pinned: null },
      }).colors;
      const fresh = { texts: structuredClone(testVerseTexts) };
      tropOverlay.prebuild!(fresh);
      expect(
        tropOverlay.pictureFor({
          items: testVerses,
          settings,
          data: fresh,
          focus: { hovered: null, pinned: null },
        }).colors,
      ).toEqual(onDemand);
    });

    it('draws the chart once the data arrives, into controls first drawn without it', () => {
      const container = document.createElement('div');
      tropOverlay.renderControls!(
        container,
        { tab: 'prose', mark: null, preview: null },
        () => {},
        null,
        () => {},
      );
      expect(container.querySelectorAll('.trop-chart button')).toHaveLength(0);
      tropOverlay.renderControls!(
        container,
        { tab: 'prose', mark: null, preview: null },
        () => {},
        {
          texts: testVerseTexts,
        },
        () => {},
      );
      expect(container.querySelectorAll('.trop-chart button').length).toBeGreaterThan(0);
    });
  });

  describe('Holds no settings of its own', () => {
    it('keeps two hosts of the same overlay independent', () => {
      const hostA = makeHost();
      const hostB = makeHost();

      const slugA =
        selectFirstMark(hostA).container.querySelector<HTMLButtonElement>('.trop-grid button')!
          .dataset.slug!;
      expect(hostB.settings.mark).toBeNull();

      const containerB = hostB.renderControls();
      const buttons = Array.from(
        containerB.querySelectorAll('.trop-grid button'),
      ) as HTMLButtonElement[];
      const other = buttons.find((b) => b.dataset.slug !== slugA) ?? buttons[1];
      if (other) {
        other.click();
        expect(hostA.settings.mark).toBe(slugA);
        expect(hostB.settings.mark).not.toBe(slugA);
      }
    });

    it('colors by the settings handed in, not by anything left over from a previous host', () => {
      const first = makeHost();
      selectFirstMark(first);

      const second = makeHost();
      expect(second.getItemColor(testVerses[0])).toBeNull();
    });

    it('survives destroy: colors still come from the settings, not module state', () => {
      const host = makeHost();
      selectFirstMark(host);
      const verse = testVerses[0];
      const before = host.getItemColor(verse);

      tropOverlay.destroy?.();

      expect(host.getItemColor(verse)).toEqual(before);
    });
  });

  describe('standing out', () => {
    const verses = [
      createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
    ];
    // Verse 1 carries a shalshelet once and a tipcha `tipchas` times; verse 2 neither.
    const textsWith = (tipchas: number): VerseTexts => ({
      'Genesis': {
        '1': {
          '1': { he: 'ב֓' + 'ב֖'.repeat(tipchas), en: '' },
          '2': { he: 'ב', en: '' },
        },
      },
    });
    const standouts = (mark: string | null, texts: VerseTexts) =>
      tropOverlay.pictureFor({
        items: verses,
        settings: { tab: 'prose', mark, preview: null },
        data: { texts },
        focus: { hovered: null, pinned: null },
      }).standout!;

    it('makes the verses holding a rare mark stand out, and no others', () => {
      expect(standouts('shalshelet', textsWith(1))).toEqual([true, false]);
    });

    // Many verses with a few tipchas, and one with far more.
    const crowd = (high: number): VerseTexts => {
      const chapter: Record<string, { he: string; en: string }> = {};
      for (let verse = 1; verse <= 300; verse++) {
        chapter[String(verse)] = { he: 'ב֖'.repeat(verse === 300 ? high : 2), en: '' };
      }
      return { 'Genesis': { '1': chapter } };
    };
    const glowing = (high: number) =>
      tropOverlay
        .pictureFor({
          items: [1, 2, 300].map((verse) => createVerse({ chapter: 1, verse })),
          settings: { tab: 'prose', mark: 'tipcha', preview: null },
          data: { texts: crowd(high) },
          focus: { hovered: null, pinned: null },
        })
        .standout!.map(Boolean);

    it('makes only a verse with an unusually high count stand out for a mark drawn by count', () => {
      expect(glowing(20)).toEqual([false, false, true]);
    });

    it('lets no count below the floor stand out', () => {
      expect(glowing(4)).toEqual([false, false, false]);
    });

    it('makes nothing stand out with no mark chosen', () => {
      expect(standouts(null, textsWith(1))).toEqual([false, false]);
    });
  });
});
