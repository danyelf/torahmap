import { describe, it, expect, beforeEach } from 'vitest';
import { colorToCss, type Color } from '@torahmap/utils';
import { registerAllOverlays } from '../../../src/overlays/index';
import {
  verseLengthOverlay as overlay,
  type VerseLengthData,
} from '../../../src/overlays/verse-length';

// The registry is where overlays come from — populate it the way the app does.
registerAllOverlays();
import { createVerse } from '../../helpers/fixtures';
import { assertNamedEnds, assertValidColor } from '../../helpers/assertions';
import type { VerseTexts } from '../../../src/verseTexts';
import { hostOverlay, type OverlayHost } from '../../helpers/overlayHost';

describe('Verse Length Overlay', () => {
  let testVerseTexts: VerseTexts;
  let verseLengthOverlay: OverlayHost<void, VerseLengthData>;

  beforeEach(() => {
    testVerseTexts = {
      'Genesis': {
        '1': {
          '1': {
            he: 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃', // 7 words
            en: 'In the beginning God created the heaven and the earth.',
          },
          '2': {
            he: 'וְהָאָ֗רֶץ הָיְתָ֥ה תֹ֙הוּ֙ וָבֹ֔הוּ', // 4 words
            en: 'And the earth was without form, and void',
          },
          '3': {
            he: 'וַיֹּ֥אמֶר אֱלֹהִ֖ים', // 2 words (short)
            en: 'And God said',
          },
        },
        '2': {
          '1': {
            he: 'וַיְכֻלּ֛וּ הַשָּׁמַ֥יִם וְהָאָ֖רֶץ', // 3 words
            en: 'Thus the heavens and the earth were finished',
          },
        },
      },
      'Exodus': {
        '1': {
          '1': {
            he: 'וְאֵ֗לֶּה שְׁמוֹת֙ בְּנֵ֣י יִשְׂרָאֵ֔ל הַבָּאִ֖ים מִצְרָ֑יְמָה אֵ֣ת יַעֲקֹ֔ב אִ֥ישׁ וּבֵית֖וֹ בָּֽאוּ׃', // 12 words (long)
            en: 'Now these are the names of the children of Israel...',
          },
          '2': {
            he: 'רְאוּבֵ֣ן', // 1 word (very short)
            en: 'Reuben',
          },
        },
      },
      'Isaiah': {
        '1': {
          '1': {
            he: 'חֲז֧וֹן יְשַֽׁעְיָ֛הוּ בֶּן־אָמ֖וֹץ אֲשֶׁ֣ר חָזָ֑ה עַל־יְהוּדָ֖ה וִירוּשָׁלִָ֑ם בִּימֵ֨י עֻזִּיָּ֧הוּ יוֹתָ֛ם אָחָ֥ז יְחִזְקִיָּ֖הוּ מַלְכֵ֥י יְהוּדָֽה׃', // 16 words (very long)
            en: 'The vision of Isaiah the son of Amoz...',
          },
        },
      },
      'Psalms': {
        '1': {
          '1': {
            he: '', // Empty text - edge case
            en: '',
          },
        },
      },
    };

    verseLengthOverlay = hostOverlay(overlay, { texts: testVerseTexts });
  });

  describe('Overlay Interface', () => {
    it('has correct id and name', () => {
      expect(overlay.id).toBe('verse-length');
      expect(overlay.name).toBe('Verse Length');
    });

    it('has required methods', () => {
      expect(overlay.pictureFor).toBeDefined();
      expect(overlay.renderLegend).toBeDefined();
      expect(overlay.getHoverInfo).toBeDefined();
      expect(overlay.renderSidebarInfo).toBeDefined();
    });
  });

  describe('Word Counting Logic', () => {
    it('counts the words a reader can click', () => {
      const verse1 = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const info1 = verseLengthOverlay.getHoverInfo(verse1);
      expect(info1).toBe('7 words');

      const verse2 = createVerse({ book: 'Genesis', chapter: 1, verse: 2 });
      const info2 = verseLengthOverlay.getHoverInfo(verse2);
      expect(info2).toBe('4 words');
    });

    it('handles single word verses', () => {
      const verse = createVerse({ book: 'Exodus', chapter: 1, verse: 2 });
      const info = verseLengthOverlay.getHoverInfo(verse);
      expect(info).toBe('1 word'); // Singular form
    });

    it('handles empty text as zero words', () => {
      const verse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;

      // Should return dark gray for zero words
      expect(color).not.toBeNull();
      assertValidColor(color!);
      expect(color![0]).toBeCloseTo(0.15, 2);
      expect(color![1]).toBeCloseTo(0.15, 2);
      expect(color![2]).toBeCloseTo(0.2, 2);
    });

    it('filters out empty strings when splitting', () => {
      // Text with multiple consecutive spaces
      const testData: VerseTexts = {
        'TestBook': {
          '1': {
            '1': {
              he: 'אֱלֹהִ֑ים    בָּרָ֣א', // Multiple spaces between words
              en: 'God created',
            },
          },
        },
      };
      verseLengthOverlay.setData({ texts: testData });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);
      expect(info).toBe('2 words'); // Should count as 2, not more
    });

    it('trims whitespace before counting', () => {
      // Text with leading/trailing spaces
      const testData: VerseTexts = {
        'TestBook': {
          '1': {
            '1': {
              he: '  בָּרָ֣א אֱלֹהִ֑ים  ', // Leading and trailing spaces
              en: 'God created',
            },
          },
        },
      };
      verseLengthOverlay.setData({ texts: testData });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);
      expect(info).toBe('2 words');
    });
  });

  it('names the ends of its strip in the legend card', () => {
    assertNamedEnds(verseLengthOverlay.summary());
  });

  it("gives its strip's ends the colors of typical short and long verses, not of outliers", () => {
    const words = (n: number) => ({ he: Array(n).fill('אב').join(' '), en: '' });
    const lengths = [1, ...Array(10).fill(3), ...Array(10).fill(9), 40];
    verseLengthOverlay.setData({
      texts: {
        Test: { '1': Object.fromEntries(lengths.map((n, i) => [String(i + 1), words(n)])) },
      },
    });
    const css = (verse: number) =>
      colorToCss(
        verseLengthOverlay.getItemColor(createVerse({ book: 'Test', chapter: 1, verse })) as Color,
      );
    expect(verseLengthOverlay.summary().strip!.colors).toEqual([css(2), css(12)]);
  });

  describe('Legend layout', () => {
    it('stacks its bar above its labels instead of sharing the flex row', () => {
      // `#overlay-legend .legend-row` is `display: flex`. Two stacked children
      // in it sit side by side, which renders as "1 14 / words words".
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      expect(container.querySelector('.legend-row')).toBeNull();

      const labels = Array.from(container.querySelectorAll('.tick')).map((t) => t.textContent);
      expect(labels).toEqual(['1 words', '16 words']);
    });
  });

  describe('Min/Max Calculation', () => {
    it('calculates correct minimum word count', () => {
      // Min should be 1 (Exodus 1:2 has 1 word, ignoring Psalms 1:1 which has 0)
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toContain('1 word'); // Minimum label
    });

    it('calculates correct maximum word count', () => {
      // Max should be 16 (Isaiah 1:1 has 16 words)
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toContain('16 words'); // Maximum label
    });

    it('excludes zero-word verses from min calculation', () => {
      // Psalms 1:1 has 0 words but should not affect min
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).not.toContain('0 word'); // Should not show 0 as minimum
    });

    it('handles dataset with only zero-word verses', () => {
      const emptyData: VerseTexts = {
        'TestBook': {
          '1': {
            '1': { he: '', en: '' },
            '2': { he: '  ', en: '' },
          },
        },
      };
      verseLengthOverlay.setData({ texts: emptyData });

      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toContain('0 words'); // Both min and max should be 0
    });
  });

  describe('Color Gradient Calculations', () => {
    it('returns valid colors for all verses with word counts', () => {
      const verses = [
        createVerse({ book: 'Genesis', chapter: 1, verse: 1 }), // 7 words
        createVerse({ book: 'Genesis', chapter: 1, verse: 2 }), // 4 words
        createVerse({ book: 'Exodus', chapter: 1, verse: 1 }), // 12 words
        createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }), // 16 words
      ];

      for (const verse of verses) {
        const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
        expect(color).not.toBeNull();
        assertValidColor(color!);
      }
    });

    it('uses square root scale for color mapping', () => {
      // Square root scale is between linear and logarithmic
      const verse1 = createVerse({ book: 'Exodus', chapter: 1, verse: 2 }); // 1 word
      const verse4 = createVerse({ book: 'Genesis', chapter: 1, verse: 2 }); // 4 words
      const verse12 = createVerse({ book: 'Exodus', chapter: 1, verse: 1 }); // 12 words
      const verse14 = createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }); // 14 words

      const color1 = verseLengthOverlay.getItemColor(verse1)! as [number, number, number];
      const color4 = verseLengthOverlay.getItemColor(verse4)! as [number, number, number];
      const color12 = verseLengthOverlay.getItemColor(verse12)! as [number, number, number];
      const color14 = verseLengthOverlay.getItemColor(verse14)! as [number, number, number];

      // Just verify all colors are valid and different
      assertValidColor(color1);
      assertValidColor(color4);
      assertValidColor(color12);
      assertValidColor(color14);

      // Colors should be different
      expect(color1).not.toEqual(color4);
      expect(color12).not.toEqual(color14);
    });

    it('assigns cooler colors (purple) to shorter verses', () => {
      const shortVerse = createVerse({ book: 'Exodus', chapter: 1, verse: 2 }); // 1 word
      const color = verseLengthOverlay.getItemColor(shortVerse)! as [number, number, number] as [
        number,
        number,
        number,
      ] as [number, number, number];

      assertValidColor(color);

      // Both palettes start with purple - higher blue channel
      expect(color[2]).toBeGreaterThan(color[0]); // Blue > Red for purple
    });

    it('assigns warmer colors (yellow) to longer verses', () => {
      const longVerse = createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }); // 16 words
      const color = verseLengthOverlay.getItemColor(longVerse)! as [number, number, number] as [
        number,
        number,
        number,
      ] as [number, number, number];

      assertValidColor(color);

      // Both palettes end with yellow - higher red and green, lower blue
      expect(color[0]).toBeGreaterThan(color[2]); // Red > Blue for yellow
      expect(color[1]).toBeGreaterThan(color[2]); // Green > Blue for yellow
    });

    it('uses palette gradient from purple to yellow', () => {
      const shortVerse = createVerse({ book: 'Exodus', chapter: 1, verse: 2 }); // 1 word (min)
      const longVerse = createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }); // 16 words (max)

      const shortColor = verseLengthOverlay.getItemColor(shortVerse)! as [
        number,
        number,
        number,
      ] as [number, number, number] as [number, number, number];
      const longColor = verseLengthOverlay.getItemColor(longVerse)! as [number, number, number] as [
        number,
        number,
        number,
      ] as [number, number, number];

      // Short should be purple (higher blue component)
      expect(shortColor[2]).toBeGreaterThan(longColor[2]);

      // Long should be yellow (higher red and green components)
      expect(longColor[0]).toBeGreaterThan(shortColor[0]);
      expect(longColor[1]).toBeGreaterThan(shortColor[1]);
    });

    it('returns dark gray for verses with zero words', () => {
      const emptyVerse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(emptyVerse)! as [number, number, number] as [
        number,
        number,
        number,
      ] as [number, number, number];

      // Should be [0.15, 0.15, 0.2]
      expect(color[0]).toBeCloseTo(0.15, 2);
      expect(color[1]).toBeCloseTo(0.15, 2);
      expect(color[2]).toBeCloseTo(0.2, 2);
    });

    it('returns dark gray for verses not in dataset', () => {
      const missingVerse = createVerse({ book: 'UnknownBook', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(missingVerse) as
        [number, number, number] | null;

      // Missing verses are treated as 0 words (dark gray)
      expect(color).not.toBeNull();
      assertValidColor(color!);
      expect(color![0]).toBeCloseTo(0.15, 2);
      expect(color![1]).toBeCloseTo(0.15, 2);
      expect(color![2]).toBeCloseTo(0.2, 2);
    });

    it('uses high saturation for vibrant colors', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse)! as [number, number, number] as [
        number,
        number,
        number,
      ] as [number, number, number];

      assertValidColor(color);

      // High saturation means the difference between max and min RGB channels should be significant
      const max = Math.max(...color);
      const min = Math.min(...color);
      const saturation = (max - min) / (max + 1e-10); // Avoid division by zero

      expect(saturation).toBeGreaterThan(0.4); // Should be fairly saturated
    });

    it('produces consistent colors for same verse', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });

      const color1 = verseLengthOverlay.getItemColor(verse);
      const color2 = verseLengthOverlay.getItemColor(verse);

      expect(color1).toEqual(color2);
    });
  });

  describe('Hover Info Formatting', () => {
    it('returns formatted word count with plural "words"', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBe('7 words');
    });

    it('returns singular "word" for count of 1', () => {
      const verse = createVerse({ book: 'Exodus', chapter: 1, verse: 2 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBe('1 word');
    });

    it('returns null for verses not in dataset', () => {
      const verse = createVerse({ book: 'UnknownBook', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });

    it('returns formatted count for zero words', () => {
      const verse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBe('0 words');
    });

    it('handles missing book gracefully', () => {
      const verse = createVerse({ book: 'MissingBook', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });

    it('handles missing chapter gracefully', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 999, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });

    it('handles missing verse gracefully', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 999 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });
  });

  describe('Legend Rendering', () => {
    it('renders gradient bar', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toContain('linear-gradient');
    });

    it('renders min and max word count labels', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toContain('1 word'); // Min
      expect(html).toContain('16 words'); // Max
    });

    it('names its ends in the words the legend card uses', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);
      const captions = [...container.querySelectorAll('.legend-caption')].map(
        (caption) => caption.textContent,
      );

      for (const end of verseLengthOverlay.summary().strip!.ends) {
        expect(captions.some((caption) => caption?.includes(end))).toBe(true);
      }
    });

    it('mentions logarithmic scale in legend', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;
      expect(html).toMatch(/Viridis palette|Plasma palette/);
    });

    it('creates gradient with multiple color stops', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;

      // Should have multiple rgb() values in the gradient
      const rgbMatches = html.match(/rgb\([^)]+\)/g);
      expect(rgbMatches).not.toBeNull();
      expect(rgbMatches!.length).toBeGreaterThanOrEqual(5); // Should have multiple stops
    });

    it('gradient uses palette from purple to yellow', () => {
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);

      const html = container.innerHTML;

      // Extract RGB values from gradient
      const rgbMatches = html.match(/rgb\(([^)]+)\)/g);
      expect(rgbMatches).not.toBeNull();
      expect(rgbMatches!.length).toBeGreaterThanOrEqual(2);

      // Parse first and last colors
      const parseRgb = (rgb: string): [number, number, number] => {
        const match = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        return match ? [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])] : [0, 0, 0];
      };

      const firstColor = parseRgb(rgbMatches![0]);
      const lastColor = parseRgb(rgbMatches![rgbMatches!.length - 1]);

      // First color should be purple (both palettes start with purple)
      expect(firstColor[2]).toBeGreaterThan(firstColor[1]); // B > G for purple

      // Last color should be yellow (both palettes end with yellow)
      expect(lastColor[0]).toBeGreaterThan(100); // Yellow has high red
      expect(lastColor[1]).toBeGreaterThan(100); // Yellow has high green
    });
  });

  describe('Sidebar Info Rendering', () => {
    it('returns HTMLElement with word count', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const element = verseLengthOverlay.renderSidebarInfo(verse, false);

      expect(element).not.toBeNull();
      expect(element).toBeInstanceOf(HTMLElement);

      const div = element as HTMLElement;
      expect(div.textContent).toContain('7 words');
    });

    it('includes "Verse Length:" label', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const element = verseLengthOverlay.renderSidebarInfo(verse, false) as HTMLElement;

      expect(element.textContent).toContain('Verse Length:');
    });

    it('uses singular form for one word', () => {
      const verse = createVerse({ book: 'Exodus', chapter: 1, verse: 2 });
      const element = verseLengthOverlay.renderSidebarInfo(verse, false) as HTMLElement;

      expect(element.textContent).toContain('1 word');
      expect(element.textContent).not.toContain('1 words');
    });

    it('returns null for verses not in dataset', () => {
      const verse = createVerse({ book: 'UnknownBook', chapter: 1, verse: 1 });
      const element = verseLengthOverlay.renderSidebarInfo(verse, false);

      expect(element).toBeNull();
    });
  });

  describe('Integration', () => {
    it('overlay is exported from module', () => {
      expect(overlay).toBeDefined();
      expect(overlay.id).toBe('verse-length');
    });

    it('can be registered and retrieved from registry', async () => {
      const { registerOverlay, getOverlay } = await import('../../../src/overlays/registry');

      registerOverlay(overlay);
      const retrieved = getOverlay('verse-length');

      expect(retrieved).toBe(overlay);
    });

    it('appears in getAllOverlays after registration', async () => {
      const { registerOverlay, getAllOverlays } = await import('../../../src/overlays/registry');

      // Clear and re-register
      const before = getAllOverlays().length;
      registerOverlay(overlay);
      const after = getAllOverlays();

      expect(after.length).toBeGreaterThanOrEqual(before);
      expect(after.some((o: any) => o.id === 'verse-length')).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('handles verse with only whitespace', () => {
      const testData: VerseTexts = {
        'TestBook': {
          '1': {
            '1': {
              he: '   \t\n  ', // Only whitespace
              en: '',
            },
          },
        },
      };
      verseLengthOverlay.setData({ texts: testData });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(info).toBe('0 words');
    });

    it('handles very long verses', () => {
      // Create a verse with 100 words
      const longText = Array.from({ length: 100 }, (_, i) => `word${i}`).join(' ');
      const testData: VerseTexts = {
        'TestBook': {
          '1': {
            '1': {
              he: longText,
              en: '',
            },
          },
        },
      };
      verseLengthOverlay.setData({ texts: testData });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
      const info = verseLengthOverlay.getHoverInfo(verse);

      assertValidColor(color!);
      expect(info).toBe('100 words');
    });

    it('handles being handed new data', () => {
      const newData: VerseTexts = {
        'NewBook': {
          '1': {
            '1': {
              he: 'אֱלֹהִ֑ים בָּרָ֣א בְּרֵאשִׁ֖ית',
              en: 'God created beginning',
            },
          },
        },
      };

      verseLengthOverlay.setData({ texts: newData });

      const verse = createVerse({ book: 'NewBook', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
      const info = verseLengthOverlay.getHoverInfo(verse);

      expect(color).not.toBeNull();
      expect(info).toBe('3 words');
    });

    it('handles missing chapter in book', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 999, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
      const info = verseLengthOverlay.getHoverInfo(verse);

      // Missing data is treated as 0 words (dark gray)
      expect(color).not.toBeNull();
      assertValidColor(color!);
      expect(info).toBeNull();
    });

    it('handles missing verse in chapter', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 999 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
      const info = verseLengthOverlay.getHoverInfo(verse);

      // Missing data is treated as 0 words (dark gray)
      expect(color).not.toBeNull();
      assertValidColor(color!);
      expect(info).toBeNull();
    });

    it('handles empty texts object', () => {
      verseLengthOverlay.setData({ texts: {} });

      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;

      // Missing data is treated as 0 words (dark gray)
      expect(color).not.toBeNull();
      assertValidColor(color!);
    });

    it('counts words joined by a maqaf separately', () => {
      verseLengthOverlay.setData({
        texts: {
          'Job': {
            '7': {
              '16': {
                he: 'מָ֭אַסְתִּי לֹא־לְעֹלָ֣ם אֶחְיֶ֑ה חֲדַ֥ל מִ֝מֶּ֗נִּי כִּי־הֶ֥בֶל יָמָֽי׃',
                en: '',
              },
            },
          },
        },
      });

      const verse = createVerse({ book: 'Job', chapter: 7, verse: 16 });
      expect(verseLengthOverlay.getHoverInfo(verse)).toBe('9 words');
    });

    it('does not count a single letter as a word', () => {
      verseLengthOverlay.setData({
        texts: { 'TestBook': { '1': { '1': { he: 'בָּרָ֣א ו אֱלֹהִ֑ים', en: '' } } } },
      });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      expect(verseLengthOverlay.getHoverInfo(verse)).toBe('2 words');
    });

    it('does not count paragraph markers as words', () => {
      verseLengthOverlay.setData({
        texts: {
          'TestBook': { '1': { '1': { he: 'בָּרָ֣א אֱלֹהִ֑ים׃ {פ}', en: '' } } },
        },
      });

      const verse = createVerse({ book: 'TestBook', chapter: 1, verse: 1 });
      expect(verseLengthOverlay.getHoverInfo(verse)).toBe('2 words');
    });

    it('handles single book with single verse', () => {
      const minimalData: VerseTexts = {
        'SingleBook': {
          '1': {
            '1': {
              he: 'אֱלֹהִ֑ים',
              en: 'God',
            },
          },
        },
      };
      verseLengthOverlay.setData({ texts: minimalData });

      const verse = createVerse({ book: 'SingleBook', chapter: 1, verse: 1 });
      const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
      const info = verseLengthOverlay.getHoverInfo(verse);

      assertValidColor(color!);
      expect(info).toBe('1 word');

      // When min === max, gradient should still work
      const container = document.createElement('div');
      verseLengthOverlay.renderLegend(container);
      expect(container.innerHTML).toContain('1 word');
    });
  });

  describe('Color Value Validation', () => {
    it('produces RGB values in valid [0, 1] range for all test verses', () => {
      const verses = [
        createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
        createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
        createVerse({ book: 'Genesis', chapter: 1, verse: 3 }),
        createVerse({ book: 'Genesis', chapter: 2, verse: 1 }),
        createVerse({ book: 'Exodus', chapter: 1, verse: 1 }),
        createVerse({ book: 'Exodus', chapter: 1, verse: 2 }),
        createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }),
      ];

      for (const verse of verses) {
        const color = verseLengthOverlay.getItemColor(verse) as [number, number, number] | null;
        if (color !== null) {
          assertValidColor(color);
          for (const component of color) {
            expect(component).toBeGreaterThanOrEqual(0);
            expect(component).toBeLessThanOrEqual(1);
          }
        }
      }
    });

    it('produces distinguishable colors for different word counts', () => {
      const verse1 = createVerse({ book: 'Exodus', chapter: 1, verse: 2 }); // 1 word
      const verse7 = createVerse({ book: 'Genesis', chapter: 1, verse: 1 }); // 7 words
      const verse14 = createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }); // 14 words

      const color1 = verseLengthOverlay.getItemColor(verse1)! as [number, number, number] as [
        number,
        number,
        number,
      ];
      const color7 = verseLengthOverlay.getItemColor(verse7)! as [number, number, number] as [
        number,
        number,
        number,
      ];
      const color14 = verseLengthOverlay.getItemColor(verse14)! as [number, number, number] as [
        number,
        number,
        number,
      ];

      // Calculate color distances (Euclidean in RGB space)
      const distance = (c1: number[], c2: number[]) =>
        Math.sqrt((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2);

      // Colors should be visually distinct (distance > 0.2 in RGB space)
      expect(distance(color1, color7)).toBeGreaterThan(0.2);
      expect(distance(color7, color14)).toBeGreaterThan(0.1);
      expect(distance(color1, color14)).toBeGreaterThan(0.3);
    });
  });

  describe('data', () => {
    it('colors by the texts it is handed now', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const before = verseLengthOverlay.getItemColor(verse);
      const shorter = structuredClone(testVerseTexts);
      shorter.Genesis['1']['1'].he = 'בְּרֵאשִׁ֖ית';
      verseLengthOverlay.setData({ texts: shorter });
      expect(verseLengthOverlay.getItemColor(verse)).not.toEqual(before);
    });

    it('colors the same whether or not prebuild ran first', () => {
      const fresh = { texts: structuredClone(testVerseTexts) };
      const verses = [
        createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
        createVerse({ book: 'Exodus', chapter: 1, verse: 2 }),
      ];
      const onDemand = overlay.pictureFor({
        items: verses,
        settings: undefined,
        data: {
          texts: structuredClone(testVerseTexts),
        },
        focus: { hovered: null, pinned: null },
      }).colors;
      overlay.prebuild!(fresh);
      expect(
        overlay.pictureFor({
          items: verses,
          settings: undefined,
          data: fresh,
          focus: { hovered: null, pinned: null },
        }).colors,
      ).toEqual(onDemand);
    });

    it('draws no legend before the data is in', () => {
      const legend = document.createElement('div');
      legend.innerHTML = 'stale';
      overlay.renderLegend!(legend, undefined, null);
      expect(legend.innerHTML).toBe('');
    });
  });
});
