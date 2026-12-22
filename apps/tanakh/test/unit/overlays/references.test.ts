import { MAP_BACKGROUND, pointAlong, squareCenter } from '@torahmap/engine';
import { colorToCss, type Color } from '@torahmap/utils';
import { apart } from '@torahmap/kit/contracts/overlay.ts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  referencesOverlay as overlay,
  type ReferencesSettings,
} from '../../../src/overlays/references';
import type { ReferenceCounts, ReferencesData } from '../../../src/overlays/references/data.ts';

import { createVerse } from '../../helpers/fixtures';
import { assertNamedEnds, assertValidColor, assertColorEquals } from '../../helpers/assertions';
import type { TanakhLayout } from '../../../src/types';
import { hostOverlay, type OverlayHost } from '../../helpers/overlayHost';
import { COMMENTATORS } from '@torahmap/overlay-catalog';
import { initBookData } from '../../../src/books';

const ISAIAH_1_1 = 'Rashi on Isaiah 1:1:1';

describe('References overlay', () => {
  let testData: ReferenceCounts;
  let testVerses: TanakhLayout[];
  let referencesOverlay: OverlayHost<ReferencesSettings, ReferencesData>;

  beforeEach(() => {
    testData = {
      'Genesis': {
        '1': {
          '1': {
            total: 150,
            categories: { 'Midrash': 50, 'Talmud': 30, 'Chasidut': 20, 'Tanakh': 50 },
          },
          '2': { total: 45, categories: { 'Midrash': 20, 'Talmud': 15, 'Kabbalah': 10 } },
          '3': { total: 0, categories: {} }, // Edge case: zero counts
        },
        '2': {
          '1': { total: 30, categories: { 'Midrash': 15, 'Halakhah': 10, 'Musar': 5 } },
        },
      },
      'Exodus': {
        '1': {
          '1': { total: 100, categories: { 'Talmud': 50, 'Halakhah': 30, 'Responsa': 20 } },
          '2': { total: 5, categories: { 'Jewish Thought': 3, 'Musar': 2 } },
        },
      },
      'Isaiah': {
        '1': {
          '1': { total: 80, categories: { 'Midrash': 40, 'Jewish Thought': 25, 'Tanakh': 15 } },
          '2': { total: 25, categories: { 'Midrash': 15, 'Responsa': 10 } },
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
      createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }),
      createVerse({ book: 'Isaiah', chapter: 1, verse: 2 }),
    ];

    referencesOverlay = hostOverlay(overlay, { counts: testData });
  });

  describe('Overlay Interface', () => {
    it('has correct id and name', () => {
      expect(referencesOverlay.overlay.id).toBe('references');
      expect(referencesOverlay.overlay.name).toBe('References');
    });
  });

  describe('data', () => {
    it('scales to the data it is handed, not to data it was handed before', () => {
      const legend = () => {
        const el = document.createElement('div');
        referencesOverlay.renderLegend(el);
        return el.innerHTML;
      };
      const before = legend();
      const doubled = structuredClone(testData);
      doubled.Genesis['1']['1'].total = 300;
      referencesOverlay.setData({ counts: doubled });
      expect(legend()).not.toBe(before);
    });

    it('draws its picker but no legend before the data is in', () => {
      const controls = document.createElement('div');
      overlay.renderControls!(
        controls,
        referencesOverlay.settings,
        () => {},
        null,
        () => {},
      );
      expect(controls.querySelector('select')).not.toBeNull();
      const legend = document.createElement('div');
      legend.innerHTML = 'stale';
      overlay.renderLegend!(legend, referencesOverlay.settings, null);
      expect(legend.innerHTML).toBe('');
    });
  });

  describe('Color Computation - Total Category', () => {
    it('returns valid colors for verses with data', () => {
      const verse = testVerses[0]; // Genesis 1:1, total: 150
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('returns different colors for different commentary counts', () => {
      const highVerse = testVerses[0]; // Genesis 1:1, total: 150
      const lowVerse = testVerses[5]; // Exodus 1:2, total: 5

      const highColor = referencesOverlay.getItemColor(highVerse) as [number, number, number];
      const lowColor = referencesOverlay.getItemColor(lowVerse) as [number, number, number];

      // Colors should be different (higher count = hotter/redder)
      expect(highColor).not.toEqual(lowColor);

      // High count should have higher red channel (heatmap goes blue->red)
      expect(highColor[0]).toBeGreaterThan(lowColor[0]);
    });

    it('returns color for verses with zero commentary', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 3 }); // total: 0
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('returns valid color for verses not in data', () => {
      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('uses logarithmic scale', () => {
      // Test that the scale is logarithmic by checking intermediate values
      const v1 = testVerses[0]; // 150 total
      const v2 = testVerses[1]; // 45 total
      const v3 = testVerses[5]; // 5 total

      const c1 = referencesOverlay.getItemColor(v1) as [number, number, number];
      const c2 = referencesOverlay.getItemColor(v2) as [number, number, number];
      const c3 = referencesOverlay.getItemColor(v3) as [number, number, number];

      // Due to log scale, the color difference between 5 and 45
      // should be greater than between 45 and 150
      const diff_low_mid = Math.abs(c2[0] - c3[0]);
      const diff_mid_high = Math.abs(c1[0] - c2[0]);

      // This is a characteristic of logarithmic scaling
      expect(diff_low_mid).toBeGreaterThan(diff_mid_high * 0.5);
    });
  });

  describe('Category Filtering', () => {
    it('filters by Midrash category', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      const verse1 = testVerses[0]; // Genesis 1:1, Midrash: 50
      const verse2 = testVerses[1]; // Genesis 1:2, Midrash: 20

      const color1 = referencesOverlay.getItemColor(verse1) as [number, number, number];
      const color2 = referencesOverlay.getItemColor(verse2) as [number, number, number];

      // Verse with more Midrash should have hotter color
      expect(color1[0]).toBeGreaterThan(color2[0]);
    });

    it('filters by Talmud category', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Talmud';
      select.dispatchEvent(new Event('change'));

      const verse = testVerses[4]; // Exodus 1:1, Talmud: 50
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('filters by Halakhah category', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Halakhah';
      select.dispatchEvent(new Event('change'));

      const verse = testVerses[4]; // Exodus 1:1, Halakhah: 30
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('returns dark color for verses without the filtered category', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Kabbalah';
      select.dispatchEvent(new Event('change'));

      const verse = testVerses[0]; // Genesis 1:1, no Kabbalah
      const color = referencesOverlay.getItemColor(verse) as [number, number, number];

      // Dark (zero value): one shade above the background.
      expect(color[0]).toBeCloseTo(MAP_BACKGROUND[0] + 0.01, 3);
    });

    it('handles multiple category switches', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      const verse = testVerses[0]; // Genesis 1:1

      // Switch to Midrash
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));
      const midrashColor = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
      assertValidColor(midrashColor as [number, number, number]);

      // Switch to Talmud
      select.value = 'Talmud';
      select.dispatchEvent(new Event('change'));
      const talmudColor = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
      assertValidColor(talmudColor as [number, number, number]);

      // Colors should be different
      expect(midrashColor).not.toEqual(talmudColor);

      // Switch back to total
      select.value = 'total';
      select.dispatchEvent(new Event('change'));
      const totalColor = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
      assertValidColor(totalColor as [number, number, number]);
    });
  });

  describe('Max Value Caching', () => {
    it('produces consistent colors for same verses', () => {
      const verse = testVerses[0];

      const color1 = referencesOverlay.getItemColor(verse);
      const color2 = referencesOverlay.getItemColor(verse);

      expect(color1).toEqual(color2);
    });

    it('recalculates colors on category change', () => {
      const container = referencesOverlay.renderControls();

      // Use verse 2 which has different relative values in total vs Midrash
      // Genesis 1:2: total 45 (max 150), Midrash 20 (max 50)
      const verse = testVerses[1];
      const totalColor = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      const midrashColor = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      // Colors should be different because relative positions differ
      // In total: 45/150 = 0.3, in Midrash: 20/50 = 0.4
      expect(totalColor).not.toEqual(midrashColor);
    });
  });

  describe('Render Controls', () => {
    it('renders category selector', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select');
      expect(select).not.toBeNull();
      expect(select?.id).toBe('category-select');
      expect(select?.classList.contains('control-select')).toBe(true);
    });

    it('includes all category options', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      const options = Array.from(select.options).map((opt) => opt.value);

      expect(options).toContain('total');
      expect(options).toContain('Talmud');
      expect(options).toContain('Midrash');
      expect(options).toContain('Halakhah');
      expect(options).toContain('Jewish Thought');
      expect(options).toContain('Chasidut');
      expect(options).toContain('Kabbalah');
      expect(options).toContain('Musar');
    });

    it('offers every category worth looking at', () => {
      // The menu and the generating script have drifted apart before: Responsa
      // was counted for months without ever appearing here, so nobody could
      // look at it.
      //
      // "Other" is the deliberate exception. It is the generator's catch-all
      // for a shelf we do not recognize, so that such a shelf shows up in the
      // regeneration output instead of vanishing. Today it holds Sefaria's
      // "Guides" — introductions to the Talmud — and it is a diagnostic for
      // whoever refreshes the data, not a lens anyone would choose.
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      const options = Array.from(select.options).map((opt) => opt.value);

      expect(options).toEqual([
        'total',
        'Commentary',
        'Quoting Commentary',
        ...COMMENTATORS,
        'Talmud',
        'Midrash',
        'Mishnah',
        'Tosefta',
        'Halakhah',
        'Responsa',
        'Jewish Thought',
        'Kabbalah',
        'Chasidut',
        'Musar',
        'Liturgy',
        'Second Temple',
      ]);
    });

    it('sets initial value to current category', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      expect(select.value).toBe('total');
    });

    it('notifies the app when the category changes', () => {
      const container = referencesOverlay.renderControls();

      const listener = vi.fn();
      referencesOverlay.onChange(listener);

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      expect(listener).toHaveBeenCalled();
    });
  });

  it('names the ends of its strip in the legend card', () => {
    assertNamedEnds(referencesOverlay.summary());
    referencesOverlay.change((s) => ({ ...s, category: 'Midrash' }));
    assertNamedEnds(referencesOverlay.summary());
  });

  describe('Render Legend', () => {
    it('renders gradient element', () => {
      const container = document.createElement('div');
      referencesOverlay.renderLegend(container);

      const gradient = container.querySelector('.legend-gradient');
      expect(gradient).not.toBeNull();
    });

    it('renders tick marks', () => {
      const container = document.createElement('div');
      referencesOverlay.renderLegend(container);

      const ticks = container.querySelector('.legend-ticks');
      expect(ticks).not.toBeNull();
    });

    // Read the labels, not the markup: `left: 100%` in a style attribute
    // satisfies a substring check for "100" whether or not that tick exists.
    const tickLabels = (container: HTMLElement) =>
      Array.from(container.querySelectorAll('.tick')).map((tick) => tick.textContent);

    function legendWithMax(total: number) {
      referencesOverlay.setData({
        counts: { 'Genesis': { '1': { '1': { total, categories: {} } } } },
      });
      const container = document.createElement('div');
      referencesOverlay.renderLegend(container);
      return container;
    }

    it('ticks the powers of ten, then the maximum', () => {
      expect(tickLabels(legendWithMax(900))).toEqual(['1', '10', '100', '900']);
    });

    it('drops the last power of ten when the maximum sits on top of it', () => {
      // The fixture tops out at 150, which is 8% from 100 on the log scale.
      const container = document.createElement('div');
      referencesOverlay.renderLegend(container);

      expect(tickLabels(container)).toEqual(['1', '10', '150']);
    });

    it('shows zero as its own swatch, in the color of an unlinked verse', () => {
      const container = document.createElement('div');
      referencesOverlay.renderLegend(container);
      const unlinked = referencesOverlay.getItemColor(
        createVerse({ book: 'Genesis', chapter: 1, verse: 3 }),
      ) as Color;

      const swatch = container.querySelector<HTMLElement>('.legend-zero-swatch')!;
      expect(swatch.getAttribute('style')).toContain(colorToCss(unlinked));
    });

    it('says what the two commentary categories count, and not the others', () => {
      const captionFor = (category: string) => {
        referencesOverlay.change((s) => ({ ...s, category }));
        const container = document.createElement('div');
        referencesOverlay.renderLegend(container);
        return container.querySelector('.legend-caption');
      };
      expect(captionFor('Commentary')).not.toBeNull();
      expect(captionFor('Quoting Commentary')).not.toBeNull();
      expect(captionFor('total')).toBeNull();
      expect(captionFor('Midrash')).toBeNull();
    });

    it('writes a thousands separator rather than abbreviating', () => {
      expect(tickLabels(legendWithMax(5000))).toContain('5,000');
    });
  });

  describe('Hover Info', () => {
    it('returns link count for total category', () => {
      const verse = testVerses[0]; // Genesis 1:1, total: 150
      const info = referencesOverlay.getHoverInfo(verse);

      expect(info).toBe('150 references');
    });

    it('returns category count when filtered', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      const verse = testVerses[0]; // Genesis 1:1, Midrash: 50
      const info = referencesOverlay.getHoverInfo(verse);

      expect(info).toBe('50 references in midrash');
    });

    it('writes one reference in the singular and large counts with a separator', () => {
      testData.Genesis['1']['2'] = { total: 1, categories: {} };
      testData.Genesis['1']['3'] = { total: 1734, categories: {} };
      referencesOverlay.setData({ counts: testData });

      expect(referencesOverlay.getHoverInfo(testVerses[1])).toBe('1 reference');
      expect(referencesOverlay.getHoverInfo(testVerses[2])).toBe('1,734 references');
    });

    it('returns null for verses without data', () => {
      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      const info = referencesOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });

    it('says "no references" for a category with zero count', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Kabbalah';
      select.dispatchEvent(new Event('change'));

      const verse = testVerses[0]; // Genesis 1:1, no Kabbalah
      const info = referencesOverlay.getHoverInfo(verse);

      expect(info).toBe('no references in Kabbalah');
    });
  });

  describe('URL State Management', () => {
    it('returns empty params for total category', () => {
      const params = referencesOverlay.toUrl();
      expect(params).toEqual({});
    });

    it('returns category param when filtered', () => {
      const container = referencesOverlay.renderControls();

      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      const params = referencesOverlay.toUrl();
      expect(params).toEqual({ category: 'Midrash' });
    });

    it('declares the category key it owns', () => {
      expect(referencesOverlay.overlay.urlParams).toEqual([
        { key: 'category', kind: 'category', default: 'total' },
      ]);
    });

    it('applies category under its own key name', () => {
      referencesOverlay.restore(new URLSearchParams('category=Midrash'));
      expect(referencesOverlay.toUrl()).toEqual({ category: 'Midrash' });
    });

    it('applies category from URL params', () => {
      referencesOverlay.restore(new URLSearchParams('category=Talmud'));

      const verse = testVerses[0]; // Genesis 1:1, Talmud: 30
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('ignores invalid URL params', () => {
      referencesOverlay.restore(new URLSearchParams('other=value'));

      const verse = testVerses[0];
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('restoring a category from a link repaints without announcing a change', () => {
      const listener = vi.fn();
      referencesOverlay.onChange(listener);

      referencesOverlay.restore(new URLSearchParams('category=Midrash'));

      expect(referencesOverlay.toUrl()).toEqual({ category: 'Midrash' });
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('handles missing book data', () => {
      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('handles missing chapter data', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 999, verse: 1 });
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('handles missing verse data', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 999 });
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('handles verses with only zero counts', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 3 }); // total: 0
      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('handles empty category object', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 3 }); // empty categories

      const container = referencesOverlay.renderControls();
      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'Midrash';
      select.dispatchEvent(new Event('change'));

      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
      expect(color).not.toBeNull();
    });

    it('handles very high commentary counts', () => {
      const highCountData: ReferenceCounts = {
        'Genesis': {
          '1': {
            '1': { total: 999999, categories: { 'Midrash': 999999 } },
          },
        },
      };
      referencesOverlay.setData({ counts: highCountData });
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });

      const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });
  });

  describe('All Categories', () => {
    const categories = [
      'Midrash',
      'Talmud',
      'Halakhah',
      'Chasidut',
      'Kabbalah',
      'Jewish Thought',
      'Musar',
      'Responsa',
      'Tanakh',
    ];

    categories.forEach((category) => {
      it(`filters by ${category} category correctly`, () => {
        const container = referencesOverlay.renderControls();

        const select = container.querySelector('select') as HTMLSelectElement;

        // Try to select the category (it might not be in the dropdown)
        select.value = category;
        if (select.value === category) {
          select.dispatchEvent(new Event('change'));

          // Get colors for all test verses
          for (const verse of testVerses) {
            const color = referencesOverlay.getItemColor(verse) as [number, number, number] | null;
            expect(color).not.toBeNull();
            assertValidColor(color as [number, number, number]);
          }
        }
      });
    });
  });

  describe('Logarithmic Heatmap', () => {
    // The colors themselves, not "whatever the color function returns" — an
    // assertion of the latter shape holds however the scale is wired up.
    it('colors a verse by where its count falls on the log scale', () => {
      const atMax = referencesOverlay.getItemColor(testVerses[0]); // 150 of 150
      const partWay = referencesOverlay.getItemColor(testVerses[1]); // 45 of 150

      assertColorEquals(atMax as number[], [1, 0.23, 0.18]);
      assertColorEquals(partWay as number[], [0.83031, 0.33996, 0.14991]);
    });

    it('draws a verse with no links darker than one linked once', () => {
      testData.Genesis['1']['2'] = { total: 1, categories: {} };
      referencesOverlay.setData({ counts: testData });
      const brightness = (verse: number) =>
        (
          referencesOverlay.getItemColor(
            createVerse({ book: 'Genesis', chapter: 1, verse }),
          ) as number[]
        ).reduce((a, b) => a + b);

      expect(brightness(3)).toBeLessThan(brightness(2));
    });

    it('gives the least linked verse the bottom of the palette', () => {
      testData.Genesis['1']['2'] = { total: 1, categories: {} };
      referencesOverlay.setData({ counts: testData });

      assertColorEquals(
        referencesOverlay.getItemColor(testVerses[1]) as number[],
        [0.14, 0.21, 0.33],
      );
    });
  });

  describe('A commentator', () => {
    const rashiOn = (verse: TanakhLayout) => {
      referencesOverlay.restore({ category: 'Rashi' });
      return referencesOverlay.getItemColor(verse);
    };

    beforeEach(() => {
      initBookData({
        books: [
          {
            name: 'Genesis',
            hebrewName: '',
            section: 'torah',
            chapters: [3, 1],
            countedAs: 'Genesis',
          },
          { name: 'Exodus', hebrewName: '', section: 'torah', chapters: [2], countedAs: 'Exodus' },
          { name: 'Isaiah', hebrewName: '', section: 'neviim', chapters: [2], countedAs: 'Isaiah' },
        ],
        layout: { minorProphetStacks: [], ketuvimStacks: [], multiColumnBooks: {} },
      });
      testData.Genesis['1']['1'].commentators = ['Rashi', 'Ramban'];
      testData.Genesis['1']['2'].commentators = ['Rashi'];
      testData.Exodus['1']['1'].commentators = ['Ramban'];
      testData.Exodus['1']['2'].citedBy = {
        Rashi: {
          text: 'Rashi on Isaiah',
          from: [ISAIAH_1_1, 'Rashi on Isaiah 1:2:1', 'Rashi on Genesis 2:1:3'],
        },
      };
      referencesOverlay.setData({ counts: testData });
    });

    it('draws a verse they only cite apart from one they comment on and one they pass over', () => {
      const colors = [testVerses[0], testVerses[5], testVerses[4]].map(rashiOn);
      expect(new Set(colors.map(String)).size).toBe(3);
    });

    it('each draw in a color of their own', () => {
      const colors = COMMENTATORS.map((name) => {
        referencesOverlay.restore({ category: name });
        return JSON.stringify(referencesOverlay.summary().swatches);
      });
      expect(new Set(colors).size).toBe(COMMENTATORS.length);
    });

    it('splits a verse they both comment on and cite between the two colors', () => {
      testData.Genesis['1']['1'].citedBy = structuredClone(testData.Exodus['1']['2'].citedBy);
      referencesOverlay.setData({ counts: testData });
      expect(rashiOn(testVerses[0])).toEqual([rashiOn(testVerses[1]), rashiOn(testVerses[5])]);
    });

    it('draws a verse cited in more comments brighter', () => {
      testData.Exodus['1']['1'] = {
        total: 1,
        categories: {},
        citedBy: { Rashi: { text: 'Rashi on Isaiah', from: [ISAIAH_1_1] } },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const brightness = (verse: TanakhLayout) =>
        (rashiOn(verse) as number[]).reduce((sum, c) => sum + c, 0);
      expect(brightness(testVerses[5])).toBeGreaterThan(brightness(testVerses[4]));
    });

    it('draws every verse they comment on alike, however many links it has', () => {
      expect(rashiOn(testVerses[0])).toEqual(rashiOn(testVerses[1]));
    });

    it('draws a verse they pass over as one nobody links to', () => {
      const unlinked = referencesOverlay.getItemColor(
        createVerse({ book: 'Genesis', chapter: 1, verse: 3 }),
      );
      expect(rashiOn(testVerses[4])).toEqual(unlinked);
      expect(rashiOn(testVerses[0])).not.toEqual(unlinked);
    });

    it('says on hover whether they comment', () => {
      referencesOverlay.restore({ category: 'Ramban' });
      expect(referencesOverlay.getHoverInfo(testVerses[0])).toContain('Ramban');
      expect(referencesOverlay.getHoverInfo(testVerses[0])).not.toEqual(
        referencesOverlay.getHoverInfo(testVerses[1]),
      );
      referencesOverlay.restore({ category: 'Rashi' });
      const hovers = [testVerses[0], testVerses[5], testVerses[4]].map((v) =>
        referencesOverlay.getHoverInfo(v),
      );
      expect(new Set(hovers).size).toBe(3);
    });

    it('keys its three colors in the legend and names the commentator in the summary', () => {
      referencesOverlay.restore({ category: 'Rashi' });
      const legend = document.createElement('div');
      referencesOverlay.renderLegend(legend);
      expect(legend.querySelectorAll('.legend-row')).toHaveLength(3);
      expect(referencesOverlay.summary()).toEqual({
        detail: 'Rashi',
        swatches: apart([testVerses[0], testVerses[5]].map((v) => colorToCss(rashiOn(v) as Color))),
      });
    });

    const sefariaParam = (verse: TanakhLayout) =>
      referencesOverlay.overlay.getSefariaConnectionParam!(
        verse,
        referencesOverlay.settings,
        referencesOverlay.data,
      );

    it('is carried in the link and opens Sefaria on their comments', () => {
      referencesOverlay.restore(new URLSearchParams('category=Rashi'));
      expect(referencesOverlay.toUrl()).toEqual({ category: 'Rashi' });
      expect(sefariaParam(testVerses[0])).toBe('Rashi');
    });

    it('opens Sefaria on the text that cites a verse they only cite', () => {
      referencesOverlay.restore({ category: 'Rashi' });
      expect(sefariaParam(testVerses[5])).toBe('Rashi on Isaiah|Quoting');
    });

    it('opens Sefaria on their comments where they both comment and cite', () => {
      testData.Genesis['1']['1'].citedBy = {
        Rashi: { text: 'Rashi on Isaiah', from: [ISAIAH_1_1] },
      };
      referencesOverlay.setData({ counts: testData });
      referencesOverlay.restore({ category: 'Rashi' });
      expect(sefariaParam(testVerses[0])).toBe('Rashi');
    });

    it('says on hover how many places cite the verse', () => {
      referencesOverlay.restore({ category: 'Rashi' });
      const once = referencesOverlay.getHoverInfo(testVerses[5]);
      testData.Exodus['1']['2'].citedBy = {
        Rashi: { text: 'Rashi on Isaiah', from: [ISAIAH_1_1] },
      };
      referencesOverlay.setData({ counts: testData });
      expect(referencesOverlay.getHoverInfo(testVerses[5])).not.toEqual(once);
    });
  });

  describe('Where a commentator cites a verse from', () => {
    // Genesis 1:1 is cited in Rashi's comments on Isaiah 1:1, both his comments there, and on
    // Genesis 1:2, in the same chapter.
    const genesis1 = createVerse({ book: 'Genesis', chapter: 1, verse: 1, x: 0 });
    const genesis2 = createVerse({ book: 'Genesis', chapter: 1, verse: 2, x: 8 });
    const exodus1 = createVerse({ book: 'Exodus', chapter: 1, verse: 1, x: 16 });
    const isaiah1 = createVerse({ book: 'Isaiah', chapter: 1, verse: 1, x: 24 });
    const exodus21 = createVerse({ book: 'Exodus', chapter: 2, verse: 1, x: 32 });
    const items = [genesis1, genesis2, exodus1, isaiah1, exodus21];

    beforeEach(() => {
      initBookData({
        books: [
          {
            name: 'Genesis',
            hebrewName: '',
            section: 'torah',
            chapters: [3, 1],
            countedAs: 'Genesis',
          },
          {
            name: 'Exodus',
            hebrewName: '',
            section: 'torah',
            chapters: [2, 11],
            countedAs: 'Exodus',
          },
          { name: 'Isaiah', hebrewName: '', section: 'neviim', chapters: [2], countedAs: 'Isaiah' },
        ],
        layout: { minorProphetStacks: [], ketuvimStacks: [], multiColumnBooks: {} },
      });
      testData.Genesis['1']['1'].citedBy = {
        Rashi: {
          text: 'Rashi on Isaiah',
          from: ['Rashi on Isaiah 1:1:1', 'Rashi on Isaiah 1:1:2', 'Rashi on Genesis 1:2:1'],
        },
      };
      referencesOverlay.setData({ counts: testData });
      referencesOverlay.restore({ category: 'Rashi' });
    });

    const grownFor = (hovered: TanakhLayout | null, pinned: TanakhLayout | null = null) => {
      const { settings, data } = referencesOverlay;
      const pointers = overlay.pointersFor!({ items, settings, data });
      return overlay.grownPointersFor!({ items, settings, data, focus: { hovered, pinned } }).map(
        ({ index }) => pointers[index],
      );
    };

    const lineFrom = (focused: TanakhLayout, other: TanakhLayout) =>
      grownFor(focused).find((p) => [p.from.x, p.to.x].includes(squareCenter(other).x));

    it('draws a stub at rest at each end of each line, toward the other end', () => {
      const { settings, data } = referencesOverlay;
      const stubs = overlay.pointersFor!({ items, settings, data }).filter((p) => p.length);
      const ends = (p: (typeof stubs)[number]) => [p.from.x, p.to.x];
      const [cited, isaiah, genesis] = [genesis1, isaiah1, genesis2].map((v) => squareCenter(v).x);
      expect(stubs.map(ends)).toEqual(
        expect.arrayContaining([
          [isaiah, cited],
          [genesis, cited],
          [cited, isaiah],
          [cited, genesis],
        ]),
      );
      expect(stubs).toHaveLength(4);
      expect(grownFor(null)).toEqual([]);
    });

    it('grows each line whole from the comment into the verse it cites, whichever end is focused', () => {
      const [line] = grownFor(isaiah1);
      expect(grownFor(isaiah1)).toHaveLength(1);
      expect(line.from).toEqual(squareCenter(isaiah1));
      expect(line.to).toEqual(squareCenter(genesis1));
      expect(line.reach).toBe(1);
      expect(line.arrowAtEnd).toBe(true);
      expect(lineFrom(genesis1, isaiah1)).toMatchObject({ from: line.from, to: line.to });
    });

    it('colors a grown line as the focused verse', () => {
      testData.Isaiah['1']['1'].commentators = ['Rashi'];
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const incoming = lineFrom(genesis1, isaiah1)!;
      const [outgoing] = grownFor(isaiah1);
      expect(outgoing.color).toEqual(referencesOverlay.getItemColor(isaiah1));
      expect(outgoing.color).not.toEqual(incoming.color);
    });

    it('grows both lines between two verses whose comments cite each other', () => {
      testData.Isaiah['1']['1'].citedBy = {
        Rashi: { text: 'Rashi on Genesis', from: ['Rashi on Genesis 1:1:1'] },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const fromTo = (p: ReturnType<typeof grownFor>[number]) => [p.from.x, p.to.x];
      const [genesis, isaiah] = [genesis1, isaiah1].map((v) => squareCenter(v).x);
      const both = [
        [isaiah, genesis],
        [genesis, isaiah],
      ];
      expect(grownFor(isaiah1).map(fromTo)).toEqual(expect.arrayContaining(both));
      expect(grownFor(isaiah1)).toHaveLength(2);
    });

    it('draws a line to a comment in the same chapter', () => {
      const [line] = grownFor(genesis2);
      expect(line.to).toEqual(squareCenter(genesis1));
    });

    it('bows a line to a verse next door clear of both squares', () => {
      const [line] = grownFor(genesis2);
      const below = Math.max(...[genesis1, genesis2].map((v) => v.y + v.size));
      const above = Math.min(...[genesis1, genesis2].map((v) => v.y));
      const { y } = pointAlong(line, 0.5);
      expect(y < above || y > below).toBe(true);
    });

    it("fades a busy comment's lines toward it, but not the lines to comments citing it", () => {
      // Rashi's comment on Exodus 1:1 cites eleven verses of Exodus 2; Exodus 1:1 itself is cited
      // in his comment on Isaiah 1:1.
      testData.Exodus['2'] = {};
      for (let verse = 1; verse <= 11; verse++) {
        testData.Exodus['2'][String(verse)] = {
          total: 1,
          categories: {},
          citedBy: { Rashi: { text: 'Rashi on Exodus', from: ['Rashi on Exodus 1:1:1'] } },
        };
      }
      testData.Exodus['1']['1'].citedBy = {
        Rashi: { text: 'Rashi on Isaiah', from: ['Rashi on Isaiah 1:1:1'] },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const fades = (from: TanakhLayout, to: TanakhLayout) => lineFrom(from, to)?.fadesAtStart;
      expect(fades(exodus1, exodus21)).toBe(true);
      expect(fades(exodus1, isaiah1)).toBeFalsy();
      expect(fades(exodus21, exodus1)).toBeFalsy();
      expect(fades(isaiah1, exodus1)).toBeFalsy();
    });

    it('grows the lines for the pinned verse while the hovered one has none', () => {
      expect(grownFor(exodus1, genesis1)).toEqual(grownFor(genesis1));
    });

    it('draws none for another commentator or category', () => {
      referencesOverlay.restore({ category: 'Ramban' });
      expect(grownFor(genesis1)).toEqual([]);
      referencesOverlay.restore({ category: 'Midrash' });
      const { settings, data } = referencesOverlay;
      expect(overlay.pointersFor!({ items, settings, data })).toEqual([]);
    });

    const paint = (hovered: TanakhLayout | null, pinned: TanakhLayout | null = null) => {
      const { settings, data } = referencesOverlay;
      return overlay.pictureFor({ items, settings, data, focus: { hovered, pinned } }).colors;
    };

    it('dims every verse but the focused one and the far ends of its lines', () => {
      const rest = paint(null);
      const focused = paint(null, genesis1);
      const sum = (color: (typeof rest)[number]) => (color as number[]).reduce((s, c) => s + c, 0);
      [genesis1, genesis2, isaiah1].forEach((verse) => {
        const i = items.indexOf(verse);
        expect(focused[i]).toEqual(rest[i]);
      });
      const unlinked = items.indexOf(exodus1);
      expect(sum(focused[unlinked])).toBeLessThan(sum(rest[unlinked]));
    });

    it('dims nothing for a verse whose citations grow no line', () => {
      testData.Genesis['1']['1'].citedBy = {
        Rashi: {
          text: 'Rashi on Genesis',
          from: ['Rashi on Genesis 1:1:1', 'Rashi on Genesis, Introduction 1'],
        },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      expect(grownFor(genesis1)).toEqual([]);
      expect(paint(genesis1)).toEqual(paint(null));
    });

    it('keeps bright a far end whose comment the data does not count', () => {
      testData.Isaiah['1']['1'] = {
        total: 1,
        categories: {},
        citedBy: { Rashi: { text: 'Rashi on Exodus', from: ['Rashi on Exodus 1:1:1'] } },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const i = items.indexOf(isaiah1);
      expect(paint(genesis1)[i]).toEqual(paint(null)[i]);
    });

    it('keeps bright the stubs at the far ends of the lines, and only those', () => {
      const { settings, data } = referencesOverlay;
      const pointers = overlay.pointersFor!({ items, settings, data });
      const bright = (hovered: TanakhLayout) =>
        overlay.brightPointersFor!({ items, settings, data, focus: { hovered, pinned: null } }).map(
          (index) => pointers[index].from,
        );
      expect(bright(genesis1)).toEqual(
        expect.arrayContaining([squareCenter(isaiah1), squareCenter(genesis2)]),
      );
      expect(bright(genesis1)).toHaveLength(2);
      expect(bright(isaiah1)).toEqual([squareCenter(genesis1), squareCenter(genesis1)]);
    });

    it('keeps bright the half of a split far end for why it is there', () => {
      // Rashi comments on Genesis 1:1, which Isaiah 1:1 cites, and his comment there cites Exodus 1:1.
      testData.Genesis['1']['1'].commentators = ['Rashi'];
      testData.Exodus['1']['1'].citedBy = {
        Rashi: { text: 'Rashi on Genesis', from: ['Rashi on Genesis 1:1:1'] },
      };
      referencesOverlay.setData({ counts: structuredClone(testData) });
      const at = items.indexOf(genesis1);
      const [comments, cited] = paint(null)[at] as Color[];
      const sum = (color: Color) => color.reduce((s, c) => s + c, 0);
      const [commentsAsCited, citedAsCited] = paint(isaiah1)[at] as Color[];
      expect(citedAsCited).toEqual(cited);
      expect(sum(commentsAsCited)).toBeLessThan(sum(comments));
      const [commentsAsSource, citedAsSource] = paint(exodus1)[at] as Color[];
      expect(commentsAsSource).toEqual(comments);
      expect(sum(citedAsSource)).toBeLessThan(sum(cited));
    });

    it('dims nothing in a category that grows no lines', () => {
      referencesOverlay.restore({ category: 'Midrash' });
      expect(paint(genesis1)).toEqual(paint(null));
    });

    it('repaints only when the hover moves the lines to another verse', () => {
      expect(referencesOverlay.hoverChangesPicture(null, genesis1)).toBe(true);
      expect(referencesOverlay.hoverChangesPicture(genesis1, isaiah1)).toBe(true);
      expect(referencesOverlay.hoverChangesPicture(exodus1, exodus21)).toBe(false);
    });

    const panelFor = (hovered: TanakhLayout, travelTo: (id: string) => void = () => {}) => {
      const panel = document.createElement('div');
      const { settings, data } = referencesOverlay;
      overlay.renderFocus!(panel, hovered, null, settings, data, travelTo);
      return panel;
    };

    it('lists each verse it is cited on once, and links to each comment there on Sefaria', () => {
      const panel = panelFor(genesis1);
      expect(panel.querySelectorAll('.citation-row')).toHaveLength(2);
      const links = [...panel.querySelectorAll('a')].map((a) => a.href);
      expect(links).toEqual([
        'https://www.sefaria.org/Rashi_on_Genesis.1.2.1',
        'https://www.sefaria.org/Rashi_on_Isaiah.1.1.1',
      ]);
    });

    it('travels to a verse from its row', () => {
      const traveled: string[] = [];
      const panel = panelFor(genesis1, (id) => traveled.push(id));
      panel.querySelectorAll('button').forEach((button) => button.click());
      expect(traveled).toEqual(['Genesis.1.2', 'Isaiah.1.1']);
    });

    it('lists, at a verse commented on, the verses cited there', () => {
      const panel = panelFor(isaiah1);
      expect(panel.querySelectorAll('.citation-row')).toHaveLength(1);
      expect(panel.querySelector('button')?.textContent).toBe('Genesis 1:1');
    });

    it('lists nothing at a verse with no citations', () => {
      expect(panelFor(exodus1).childElementCount).toBe(0);
    });
  });

  describe('pictureFor', () => {
    it('answers for settings it is handed without changing what it is showing', () => {
      referencesOverlay.restore({ category: 'Midrash' });

      const items = [createVerse({ book: 'Genesis', chapter: 1, verse: 1 })];

      // Asking about another category must not move the overlay off Midrash.
      referencesOverlay.overlay.pictureFor({
        items,
        settings: referencesOverlay.fromUrl({ category: 'total' }),
        data: referencesOverlay.data,
        focus: { hovered: null, pinned: null },
      }).colors;
      expect(referencesOverlay.toUrl()).toEqual({ category: 'Midrash' });

      // And asking about the category it is on must agree with what it paints.
      expect(
        referencesOverlay.overlay.pictureFor({
          items,
          settings: referencesOverlay.fromUrl({ category: 'Midrash' }),
          data: referencesOverlay.data,
          focus: { hovered: null, pinned: null },
        }).colors,
      ).toEqual([referencesOverlay.getItemColor(items[0])]);
    });
  });
});
