import { type Color, rgbToHsl, HOVER_LINGER_MS } from '@torahmap/utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { haftarahOverlay as overlay } from '../../../src/overlays/haftarah';
import { hostOverlay } from '../../helpers/overlayHost';
import { createVerse, SAMPLE_HAFTARAH_MAPPINGS, SAMPLE_STRUCTURE } from '../../helpers/fixtures';
import { assertValidColor } from '../../helpers/assertions';
import { toolsPicture } from '@torahmap/shell/itemColoring.ts';
import { getDefaultColor } from '../../../src/baseColor';
import type { TanakhLayout } from '../../../src/types';
import type { HaftarahData } from '../../../src/overlays/haftarah/readings';
import { DIMMED_GRAY } from '@torahmap/shell/constants.ts';

const DATA: HaftarahData = { mappings: SAMPLE_HAFTARAH_MAPPINGS, structure: SAMPLE_STRUCTURE };
const haftarahOverlay = hostOverlay(overlay, DATA);

const sum = (c: Color) => c[0] + c[1] + c[2];

describe('Haftarah Overlay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    haftarahOverlay.setData(DATA);
    // The custom is held by the same host across tests, so start each one on
    // the default the way switching to the overlay fresh would.
    haftarahOverlay.restore({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    haftarahOverlay.destroy();
  });

  describe('Overlay Interface', () => {
    it('has correct id and name', () => {
      expect(haftarahOverlay.overlay.id).toBe('haftarah');
      expect(haftarahOverlay.overlay.name).toBe('Haftarah');
    });
  });

  describe('Custom setting in the URL', () => {
    // The URL carries the Ashkenazi/Sephardi choice, so a reload keeps it.
    beforeEach(() => {
      haftarahOverlay.restore({ custom: 'ashkenazi' });
    });

    it('declares the keys it owns', () => {
      expect(haftarahOverlay.overlay.urlParams).toEqual([
        { key: 'custom', kind: 'token', allowed: ['ashkenazi', 'sephardi'], default: 'ashkenazi' },
        { key: 'reading', kind: 'token' },
      ]);
    });

    it('reports nothing while on the default (Ashkenazi)', () => {
      expect(haftarahOverlay.toUrl()).toEqual({});
    });

    it('reports the Sephardi custom once it is chosen', () => {
      const container = haftarahOverlay.renderControls();
      const select = container.querySelector('select') as HTMLSelectElement;
      select.value = 'sephardi';
      select.dispatchEvent(new Event('change'));

      expect(haftarahOverlay.toUrl()).toEqual({ custom: 'sephardi' });
    });

    it('restores the Sephardi custom and reports it back', () => {
      haftarahOverlay.restore({ custom: 'sephardi' });
      expect(haftarahOverlay.toUrl()).toEqual({ custom: 'sephardi' });
    });

    it('switches back to Ashkenazi when asked to', () => {
      haftarahOverlay.restore({ custom: 'sephardi' });
      haftarahOverlay.restore({ custom: 'ashkenazi' });
      expect(haftarahOverlay.toUrl()).toEqual({});
    });

    it('falls back to the default when the value is not recognized', () => {
      haftarahOverlay.restore({ custom: 'sephardi' });
      haftarahOverlay.restore({ custom: 'yemenite' });
      expect(haftarahOverlay.toUrl()).toEqual({});
    });

    it('draws the dropdown from the custom a link restored', () => {
      haftarahOverlay.restore({ custom: 'sephardi' });

      const container = haftarahOverlay.renderControls();

      expect(container.querySelector('select')?.value).toBe('sephardi');
    });

    it('does not announce a restore as a change, leaving that to the restorer', () => {
      // Restoring is not a change the reader made. The caller that read the
      // link repaints; announcing it here would make the restore turn around
      // and write the settings straight back into the URL.
      const listener = vi.fn();
      haftarahOverlay.onChange(listener);

      haftarahOverlay.restore({ custom: 'sephardi' });

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('data', () => {
    it('draws the custom picker, and the key once the readings arrive', () => {
      const container = document.createElement('div');
      const settings = { custom: 'ashkenazi' as const, preview: null, reading: null };
      overlay.renderControls!(
        container,
        settings,
        () => {},
        null,
        () => {},
      );
      expect(container.querySelector('#custom-select')).not.toBeNull();
      expect(container.querySelector('.haftarah-key')).toBeNull();
      overlay.renderControls!(
        container,
        settings,
        () => {},
        {
          mappings: SAMPLE_HAFTARAH_MAPPINGS,
          structure: SAMPLE_STRUCTURE,
        },
        () => {},
      );
      expect(container.querySelector('.haftarah-key')).not.toBeNull();
    });

    it('draws no legend before the readings are in', () => {
      const legend = document.createElement('div');
      legend.innerHTML = 'stale';
      overlay.renderLegend!(legend, { custom: 'ashkenazi', preview: null, reading: null }, null);
      expect(legend.innerHTML).toBe('');
    });
  });

  describe('Torah Verses (Parshiot)', () => {
    it('returns color for Torah verses in a parsha', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('returns consistent color for same parsha', () => {
      const verse1 = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const verse2 = createVerse({ book: 'Genesis', chapter: 5, verse: 10 });

      const color1 = haftarahOverlay.getItemColor(verse1);
      const color2 = haftarahOverlay.getItemColor(verse2);

      expect(color1).toEqual(color2);
    });

    it('returns different colors for different parshiot', () => {
      const bereshitVerse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const noachVerse = createVerse({ book: 'Genesis', chapter: 7, verse: 1 });

      const color1 = haftarahOverlay.getItemColor(bereshitVerse);
      const color2 = haftarahOverlay.getItemColor(noachVerse);

      expect(color1).not.toEqual(color2);
    });
  });

  describe('Haftarah Verses (Parshiot)', () => {
    it('returns color for haftarah verses', () => {
      // Isaiah 42:5-21 is haftarah for Bereshit (Ashkenazi)
      const verse = createVerse({ book: 'Isaiah', chapter: 42, verse: 10 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('haftarah has same color as its Torah portion', () => {
      const torahVerse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const haftarahVerse = createVerse({ book: 'Isaiah', chapter: 42, verse: 10 });

      const torahColor = haftarahOverlay.getItemColor(torahVerse) as
        [number, number, number] | null;
      const haftarahColor = haftarahOverlay.getItemColor(haftarahVerse) as
        [number, number, number] | null;

      expect(torahColor).toEqual(haftarahColor);
    });
  });

  describe('Special Occasions', () => {
    it('returns color for special occasion haftarah verses', () => {
      // Isaiah 66 is haftarah for Shabbat Rosh Chodesh
      const verse = createVerse({ book: 'Isaiah', chapter: 66, verse: 10 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('returns color for high holiday haftarah verses', () => {
      // I Samuel 1-2 is haftarah for Rosh Hashanah Day 1
      const verse = createVerse({ book: 'I Samuel', chapter: 1, verse: 10 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      assertValidColor(color as [number, number, number]);
    });

    it('special occasions have different colors than parshiot', () => {
      const parshaVerse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const occasionVerse = createVerse({ book: 'Isaiah', chapter: 66, verse: 10 });

      const parshaColor = haftarahOverlay.getItemColor(parshaVerse) as
        [number, number, number] | null;
      const occasionColor = haftarahOverlay.getItemColor(occasionVerse) as
        [number, number, number] | null;

      expect(parshaColor).not.toEqual(occasionColor);
    });
  });

  describe('Hover Info', () => {
    it('returns hover info for Torah verses', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const info = haftarahOverlay.getHoverInfo(verse);

      expect(info).toContain('Bereshit');
      expect(info).toContain('בראשית');
    });

    it('returns hover info for haftarah verses', () => {
      const verse = createVerse({ book: 'Isaiah', chapter: 42, verse: 10 });
      const info = haftarahOverlay.getHoverInfo(verse);

      expect(info).toContain('Bereshit');
      expect(info).toContain('Haftarah');
    });

    it('returns hover info for special occasion haftarah', () => {
      const verse = createVerse({ book: 'Isaiah', chapter: 66, verse: 10 });
      const info = haftarahOverlay.getHoverInfo(verse);

      expect(info).toContain('Shabbat Rosh Chodesh');
    });

    it('returns null for non-haftarah verses', () => {
      const verse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const info = haftarahOverlay.getHoverInfo(verse);

      expect(info).toBeNull();
    });
  });

  describe('Render Legend', () => {
    it('counts the portions and the special occasions', () => {
      const container = document.createElement('div');
      haftarahOverlay.renderLegend(container);

      expect(container.textContent).toContain('2 Torah portions and 2 special occasions');
    });
  });

  describe('The key', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => vi.useRealTimers());

    const genesis = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
    const bereshitHaftarah = createVerse({ book: 'Isaiah', chapter: 42, verse: 5 });
    const noach = createVerse({ book: 'Genesis', chapter: 7, verse: 1 });
    const psalms = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });

    const BERESHIT = 'Bereshit';
    const ROSH_CHODESH = 'Shabbat Rosh Chodesh';

    function keyRows(container: HTMLElement) {
      return [...container.querySelectorAll('.haftarah-key-row')].map((row) => ({
        label: row.querySelector('.haftarah-key-label')!.textContent,
        readings: [...row.querySelectorAll<HTMLElement>('[data-reading]')].map((el) => ({
          name: el.title,
          reading: el.dataset.reading,
        })),
      }));
    }

    function swatch(container: HTMLElement, reading: string): HTMLElement {
      return container.querySelector<HTMLElement>(`[data-reading="${reading}"]`)!;
    }

    const preview = (reading: string | null) =>
      haftarahOverlay.change((current) => ({ ...current, preview: reading }));

    /** Hand over the sample data with Rosh Chodesh's haftarah under `custom` replaced by `ranges`. */
    function loadRoshChodesh(custom: 'ashkenazi' | 'sephardi', ranges: unknown[]) {
      const changed = structuredClone(SAMPLE_HAFTARAH_MAPPINGS);
      changed.specialOccasions[0].haftarah[custom] = ranges as never;
      haftarahOverlay.setData({ mappings: changed, structure: SAMPLE_STRUCTURE });
    }

    it('keys each book by its portions, and occasions by category', () => {
      const container = haftarahOverlay.renderControls();

      expect(keyRows(container)).toEqual([
        {
          label: 'Genesis',
          readings: [
            { name: 'Bereshit', reading: 'Bereshit' },
            { name: 'Noach', reading: 'Noach' },
          ],
        },
        {
          label: 'High Holidays',
          readings: [{ name: 'Rosh Hashanah Day 1', reading: 'Rosh Hashanah Day 1' }],
        },
        {
          label: 'Rosh Chodesh',
          readings: [{ name: 'Shabbat Rosh Chodesh', reading: 'Shabbat Rosh Chodesh' }],
        },
      ]);
    });

    it('is built once, so a redraw keeps the swatch under the pointer', () => {
      const container = haftarahOverlay.renderControls();
      const before = swatch(container, BERESHIT);
      haftarahOverlay.change((current) => ({ ...current, custom: 'sephardi' }));

      expect(swatch(container, BERESHIT)).toBe(before);
    });

    it('previews a reading while the pointer is over it, and not once it has left', () => {
      const container = haftarahOverlay.renderControls();
      swatch(container, BERESHIT).dispatchEvent(new Event('pointerover', { bubbles: true }));
      expect(haftarahOverlay.settings.preview).toBe(BERESHIT);

      container.querySelector('.haftarah-key')!.dispatchEvent(new Event('pointerleave'));
      vi.advanceTimersByTime(HOVER_LINGER_MS);
      expect(haftarahOverlay.settings.preview).toBeNull();
    });

    it('keeps a preview out of the link', () => {
      preview(BERESHIT);
      expect(haftarahOverlay.toUrl()).toEqual({});
    });

    it('lights a previewed reading, darkens the others, and grays the rest', () => {
      const cold = [genesis, bereshitHaftarah, noach].map(
        (v) => haftarahOverlay.getItemColor(v) as Color,
      );
      preview(BERESHIT);
      const [hotTorah, hotHaftarah, darkNoach] = [genesis, bereshitHaftarah, noach].map(
        (v) => haftarahOverlay.getItemColor(v) as Color,
      );

      expect(sum(hotTorah)).toBeGreaterThan(sum(cold[0]));
      expect(sum(hotHaftarah)).toBeGreaterThan(sum(cold[1]));
      expect(sum(darkNoach)).toBeLessThan(sum(cold[2]));
      expect(haftarahOverlay.getItemColor(psalms)).toEqual(DIMMED_GRAY);
    });

    describe('a verse shared by two readings', () => {
      // Bereshit's Ashkenazi haftarah is Isaiah 42:5-21; Rosh Chodesh gets 42:18-25, so 42:18-21 are in both.
      const only = createVerse({ book: 'Isaiah', chapter: 42, verse: 10 });
      const both = createVerse({ book: 'Isaiah', chapter: 42, verse: 19 });
      const otherOnly = createVerse({ book: 'Isaiah', chapter: 42, verse: 23 });

      beforeEach(() =>
        loadRoshChodesh('ashkenazi', [
          { book: 'Isaiah', start: { chapter: 42, verse: 18 }, end: { chapter: 42, verse: 25 } },
        ]),
      );

      const color = (v: typeof genesis, hovered: typeof genesis | null, preview: string | null) =>
        haftarahOverlay.overlay.pictureFor({
          items: [v],
          settings: { ...haftarahOverlay.settings, preview },
          data: haftarahOverlay.data,
          focus: { hovered, pinned: null },
        }).colors[0] as Color;
      const lit = (
        target: typeof genesis,
        hovered: typeof genesis | null,
        preview: string | null = null,
      ) => sum(color(target, hovered, preview)) > sum(color(target, null, null));

      it('lights both readings when the verse is in both', () => {
        expect(lit(only, both)).toBe(true);
        expect(lit(otherOnly, both)).toBe(true);
      });

      it('lights only the reading a verse of just one belongs to', () => {
        expect(lit(only, only)).toBe(true);
        expect(lit(otherOnly, only)).toBe(false);
        expect(lit(only, otherOnly)).toBe(false);
        expect(lit(otherOnly, otherOnly)).toBe(true);
      });

      it('lights only the reading chosen in the key, and keeps the shared verse split', () => {
        expect(lit(otherOnly, null, ROSH_CHODESH)).toBe(true);
        expect(lit(only, null, ROSH_CHODESH)).toBe(false);
        expect(Array.isArray(color(both, null, ROSH_CHODESH))).toBe(true);
      });
    });

    it('leaves the map hover out of the colors while a reading is previewed', () => {
      preview(BERESHIT);
      expect(haftarahOverlay.hoverChangesPicture(null, noach)).toBe(false);
    });
  });

  describe('A reading named in a story stop', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => vi.useRealTimers());

    const genesis = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
    const noach = createVerse({ book: 'Genesis', chapter: 7, verse: 1 });
    const psalms = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
    const brightness = (v: typeof genesis) => sum(haftarahOverlay.getItemColor(v) as Color);
    const brightnessUnder = (v: typeof genesis, hovered: typeof genesis | null) =>
      sum(
        haftarahOverlay.overlay.pictureFor({
          items: [v],
          settings: haftarahOverlay.settings,
          data: DATA,
          focus: { hovered, pinned: null },
        }).colors[0] as Color,
      );

    it('reads a name with spaces and punctuation, and writes it into a link that restores it', () => {
      haftarahOverlay.restore({ reading: 'Rosh Hashanah Day 1' });
      expect(haftarahOverlay.settings.reading).toBe('Rosh Hashanah Day 1');
      expect(haftarahOverlay.toUrl()).toEqual({ reading: 'Rosh Hashanah Day 1' });
      expect(haftarahOverlay.fromUrl(haftarahOverlay.toUrl()).reading).toBe('Rosh Hashanah Day 1');

      haftarahOverlay.restore({ reading: "Tisha B'Av, Morning" });
      expect(haftarahOverlay.settings.reading).toBe("Tisha B'Av, Morning");
    });

    it('names no reading when the link names none', () => {
      expect(haftarahOverlay.settings.reading).toBeNull();
      expect(haftarahOverlay.toUrl()).toEqual({});
    });

    it('lights the reading exactly as hovering it in the key does', () => {
      haftarahOverlay.change((current) => ({ ...current, preview: 'Bereshit' }));
      const previewed = [genesis, noach, psalms].map((v) => haftarahOverlay.getItemColor(v));

      haftarahOverlay.restore({ reading: 'Bereshit' });

      expect([genesis, noach, psalms].map((v) => haftarahOverlay.getItemColor(v))).toEqual(
        previewed,
      );
    });

    it('lights nothing for a name no reading has', () => {
      const cold = brightness(genesis);
      haftarahOverlay.restore({ reading: 'Nonesuch' });
      expect(brightness(genesis)).toBe(cold);
      expect(haftarahOverlay.getItemColor(psalms)).toBeNull();
    });

    it('gives way to a reading hovered in the key, and returns when it is left', () => {
      haftarahOverlay.restore({ reading: 'Bereshit' });
      const container = haftarahOverlay.renderControls();
      const noachSwatch = container.querySelector<HTMLElement>('[data-reading="Noach"]')!;

      noachSwatch.dispatchEvent(new Event('pointerover', { bubbles: true }));
      expect(brightness(noach)).toBeGreaterThan(brightness(genesis));

      container.querySelector('.haftarah-key')!.dispatchEvent(new Event('pointerleave'));
      vi.advanceTimersByTime(HOVER_LINGER_MS);
      expect(haftarahOverlay.settings.reading).toBe('Bereshit');
      expect(brightness(genesis)).toBeGreaterThan(brightness(noach));
    });

    it('gives way to a hovered verse of another reading on the map', () => {
      haftarahOverlay.restore({ reading: 'Bereshit' });
      expect(brightnessUnder(noach, noach)).toBeGreaterThan(brightnessUnder(genesis, noach));
    });

    it('keeps a chosen reading lit over a pinned verse of another, until the pin is the only choice', () => {
      const under = (v: typeof genesis, pinned: typeof genesis | null) =>
        sum(
          haftarahOverlay.overlay.pictureFor({
            items: [v],
            settings: haftarahOverlay.settings,
            data: DATA,
            focus: { hovered: null, pinned: pinned },
          }).colors[0] as Color,
        );
      haftarahOverlay.restore({ reading: 'Bereshit' });
      expect(under(genesis, noach)).toBeGreaterThan(under(noach, noach));
      haftarahOverlay.restore({});
      expect(under(noach, noach)).toBeGreaterThan(under(genesis, noach));
    });

    it('answers a pin move only while no reading is lit', () => {
      expect(
        haftarahOverlay.overlay.pinChangesPicture!(null, noach, haftarahOverlay.settings, DATA),
      ).toBe(true);
      haftarahOverlay.restore({ reading: 'Bereshit' });
      expect(
        haftarahOverlay.overlay.pinChangesPicture!(null, noach, haftarahOverlay.settings, DATA),
      ).toBe(false);
      // A name no reading has lights nothing, so the pin shows.
      haftarahOverlay.restore({ reading: 'Nonesuch' });
      expect(
        haftarahOverlay.overlay.pinChangesPicture!(null, noach, haftarahOverlay.settings, DATA),
      ).toBe(true);
    });

    it('stays lit while the map hover is on a verse outside every reading', () => {
      haftarahOverlay.restore({ reading: 'Bereshit' });
      expect(brightnessUnder(genesis, psalms)).toBe(brightnessUnder(genesis, null));
      expect(brightnessUnder(genesis, psalms)).toBeGreaterThan(brightnessUnder(noach, psalms));
    });
  });

  describe('Jumping to a reading', () => {
    const idsOf = (name: string) => {
      const container = haftarahOverlay.renderControls();
      return {
        container,
        swatch: container.querySelector<HTMLElement>(`[data-reading="${name}"]`)!,
      };
    };
    const links = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.haftarah-jump')];

    it('pins a reading and fits its Torah portion when its swatch is clicked', () => {
      const { swatch } = idsOf('Bereshit');
      swatch.click();
      expect(haftarahOverlay.settings.reading).toBe('Bereshit');
      const [fitted] = haftarahOverlay.fits;
      expect(fitted).toContain('Genesis.1.1');
      expect(fitted).not.toContain('Isaiah.42.5');
    });

    it('fits the haftarah for an occasion, which has no Torah portion', () => {
      const { swatch, container } = idsOf('Shabbat Rosh Chodesh');
      swatch.click();
      expect(haftarahOverlay.fits.at(-1)).toContain('Isaiah.66.1');
      expect(links(container.querySelector('.haftarah-card')!)).toHaveLength(1);
    });

    it('fits the haftarah of the custom chosen since the key was drawn', () => {
      const { container } = idsOf('Rosh Hashanah Day 1');
      const select = container.querySelector<HTMLSelectElement>('#custom-select')!;
      select.value = 'sephardi';
      select.dispatchEvent(new Event('change'));
      container.querySelector<HTMLElement>('[data-reading="Rosh Hashanah Day 1"]')!.click();
      expect(haftarahOverlay.fits.at(-1)).toContain('I.Samuel.2.9');
      expect(haftarahOverlay.fits.at(-1)).not.toContain('I.Samuel.2.10');
    });

    it('shows a card for the pinned reading that links to both places, and clears it', () => {
      haftarahOverlay.restore({ reading: 'Bereshit' });
      const container = haftarahOverlay.renderControls();
      const card = container.querySelector<HTMLElement>('.haftarah-card')!;
      expect(card.hidden).toBe(false);
      const [torah, haftarah] = links(card);
      haftarah.click();
      expect(haftarahOverlay.fits.at(-1)).toContain('Isaiah.42.5');
      torah.click();
      expect(haftarahOverlay.fits.at(-1)).toContain('Genesis.1.1');

      card.querySelector<HTMLElement>('.haftarah-card-clear')!.click();
      expect(haftarahOverlay.settings.reading).toBeNull();
      expect(card.hidden).toBe(true);
    });

    it('offers each reading of a pinned verse as links in its popup', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      expect(haftarahOverlay.renderSidebarInfo(verse, false)).toBeNull();
      const box = haftarahOverlay.renderSidebarInfo(verse, true)!;
      const [, haftarah] = links(box);
      haftarah.click();
      expect(haftarahOverlay.settings.reading).toBe('Bereshit');
      expect(haftarahOverlay.fits.at(-1)).toContain('Isaiah.42.5');
    });

    describe('pinning a verse', () => {
      const cardName = (container: HTMLElement) =>
        container.querySelector<HTMLElement>('.haftarah-card-title')?.textContent;

      it('makes its reading the pinned one, so the card follows the pin', () => {
        haftarahOverlay.restore({ reading: 'Bereshit' });
        const container = haftarahOverlay.renderControls();
        haftarahOverlay.pin(createVerse({ book: 'Genesis', chapter: 7, verse: 1 }));
        expect(haftarahOverlay.settings.reading).toBe('Noach');
        expect(cardName(container)).toContain('Noach');
      });

      it('takes the reading a haftarah verse belongs to', () => {
        const container = haftarahOverlay.renderControls();
        haftarahOverlay.pin(createVerse({ book: 'Isaiah', chapter: 42, verse: 5 }));
        expect(haftarahOverlay.settings.reading).toBe('Bereshit');
        expect(cardName(container)).toContain('Bereshit');
      });

      it('leaves the card empty for a verse in two readings, which both stay lit', () => {
        const shared = structuredClone(SAMPLE_HAFTARAH_MAPPINGS);
        shared.specialOccasions[0].haftarah.ashkenazi = [
          { book: 'Isaiah', start: { chapter: 42, verse: 18 }, end: { chapter: 42, verse: 25 } },
        ];
        haftarahOverlay.setData({ mappings: shared, structure: SAMPLE_STRUCTURE });
        haftarahOverlay.restore({ reading: 'Noach' });
        const container = haftarahOverlay.renderControls();
        haftarahOverlay.pin(createVerse({ book: 'Isaiah', chapter: 42, verse: 19 }));
        expect(haftarahOverlay.settings.reading).toBeNull();
        expect(container.querySelector<HTMLElement>('.haftarah-card')!.hidden).toBe(true);
      });

      it('clears the reading and its card for a verse in none', () => {
        haftarahOverlay.restore({ reading: 'Bereshit' });
        const container = haftarahOverlay.renderControls();
        haftarahOverlay.pin(createVerse({ book: 'Psalms', chapter: 1, verse: 1 }));
        expect(haftarahOverlay.settings.reading).toBeNull();
        expect(container.querySelector<HTMLElement>('.haftarah-card')!.hidden).toBe(true);
      });
    });

    it('says nothing in the popup for a verse in no reading', () => {
      const psalms = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      expect(haftarahOverlay.renderSidebarInfo(psalms, true)).toBeNull();
    });
  });

  describe('Multi-Item Verses', () => {
    it('returns color for haftarah verse (single item)', () => {
      // Isaiah 54:1-10 is Noach haftarah in our sample
      // This verse is only in Noach haftarah in our sample
      const verse = createVerse({ book: 'Isaiah', chapter: 54, verse: 5 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      // Should return a single color since there's no overlap in sample
      expect(color).not.toBeNull();

      // The return can be Color or Color[], so check both cases
      if (Array.isArray(color) && Array.isArray(color[0])) {
        // Array of colors - multi-item verse
        for (const c of color as unknown as [number, number, number][]) {
          assertValidColor(c);
        }
      } else {
        // Single color
        assertValidColor(color as [number, number, number]);
      }
    });
  });

  describe('Color Distribution', () => {
    it('distributes colors across rainbow spectrum', () => {
      const verse1 = createVerse({ book: 'Genesis', chapter: 1, verse: 1 }); // First parsha
      const verse2 = createVerse({ book: 'Isaiah', chapter: 66, verse: 10 }); // First special occasion

      const color1 = haftarahOverlay.getItemColor(verse1) as [number, number, number];
      const color2 = haftarahOverlay.getItemColor(verse2) as [number, number, number];

      expect(color1).not.toBeNull();
      expect(color2).not.toBeNull();

      // Colors should be different (different items get different hues)
      expect(color1).not.toEqual(color2);
    });

    it('colors are valid RGB values', () => {
      const verse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number];

      expect(color[0]).toBeGreaterThanOrEqual(0);
      expect(color[0]).toBeLessThanOrEqual(1);
      expect(color[1]).toBeGreaterThanOrEqual(0);
      expect(color[1]).toBeLessThanOrEqual(1);
      expect(color[2]).toBeGreaterThanOrEqual(0);
      expect(color[2]).toBeLessThanOrEqual(1);
    });
  });

  describe('Non-Relevant Verses', () => {
    it('returns null for non-Torah non-haftarah verses', () => {
      const verse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toBeNull();
    });

    it('returns null for book not in any reading', () => {
      const verse = createVerse({ book: 'Ruth', chapter: 1, verse: 1 });
      const color = haftarahOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toBeNull();
    });
  });

  describe('which hover moves change the colors (hoverChangesPicture)', () => {
    const torahVerse = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
    const psalmsVerse = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
    const ruthVerse = createVerse({ book: 'Ruth', chapter: 1, verse: 1 });

    it('is true from no hover onto a verse of a reading, and back', () => {
      expect(haftarahOverlay.hoverChangesPicture(null, torahVerse)).toBe(true);
      expect(haftarahOverlay.hoverChangesPicture(torahVerse, null)).toBe(true);
    });

    it('is true from a verse of a reading onto one outside every reading', () => {
      expect(haftarahOverlay.hoverChangesPicture(torahVerse, psalmsVerse)).toBe(true);
    });

    it('is false between verses outside every reading, or off the map', () => {
      expect(haftarahOverlay.hoverChangesPicture(psalmsVerse, ruthVerse)).toBe(false);
      expect(haftarahOverlay.hoverChangesPicture(psalmsVerse, null)).toBe(false);
    });

    it('is false when the hovered verse stays the same', () => {
      expect(haftarahOverlay.hoverChangesPicture(torahVerse, torahVerse)).toBe(false);
    });

    it('judges relevance against the settings it is handed, not a stale custom', () => {
      // A verse that is only a haftarah verse under Sephardi: Isaiah 43:5 is
      // read for Bereshit in the sample data under Sephardi, not Ashkenazi.
      const sephardiOnly = createVerse({ book: 'Isaiah', chapter: 43, verse: 5 });

      haftarahOverlay.restore({ custom: 'sephardi' });
      expect(haftarahOverlay.hoverChangesPicture(null, sephardiOnly)).toBe(true);

      haftarahOverlay.restore({ custom: 'ashkenazi' });
      expect(haftarahOverlay.hoverChangesPicture(null, sephardiOnly)).toBe(false);
    });
  });

  describe('pictureFor', () => {
    it('answers for a custom it is handed without changing its own', () => {
      haftarahOverlay.restore({ custom: 'sephardi' });

      const items = [createVerse({ book: 'Genesis', chapter: 1, verse: 1 })];
      haftarahOverlay.overlay.pictureFor({
        items,
        settings: haftarahOverlay.fromUrl({ custom: 'ashkenazi' }),
        data: DATA,
        focus: { hovered: null, pinned: null },
      }).colors;

      expect(haftarahOverlay.toUrl()).toEqual({ custom: 'sephardi' });
    });

    it('brightens the hovered pairing, darkens other readings to a tint, and grays the rest', () => {
      const torah = createVerse({ book: 'Genesis', chapter: 1, verse: 1 });
      const itsHaftarah = createVerse({ book: 'Isaiah', chapter: 42, verse: 5 });
      const otherParsha = createVerse({ book: 'Genesis', chapter: 7, verse: 1 });
      const noReading = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const items = [torah, itsHaftarah, otherParsha, noReading];
      const settings = haftarahOverlay.fromUrl({ custom: 'ashkenazi' });

      const cold = haftarahOverlay.overlay.pictureFor({
        items,
        settings,
        data: DATA,
        focus: { hovered: null, pinned: null },
      }).colors as (Color | null)[];
      const hot = haftarahOverlay.overlay.pictureFor({
        items,
        settings,
        data: DATA,
        focus: { hovered: torah, pinned: null },
      }).colors as Color[];

      for (const i of [0, 1]) {
        hot[i].forEach((channel, c) => expect(channel).toBeGreaterThanOrEqual(cold[i]![c]));
        expect(sum(hot[i])).toBeGreaterThan(sum(cold[i]!));
      }

      // Noach keeps its hue, darkened.
      expect(sum(hot[2])).toBeLessThan(sum(cold[2]!));
      expect(Math.round(rgbToHsl(hot[2]).h)).toBe(Math.round(rgbToHsl(cold[2]!).h));

      expect(cold[3]).toBeNull();
      const [r, g, b] = hot[3];
      expect(r).toBe(g);
      expect(g).toBe(b);
      expect(r).toBeLessThan(0.25);
    });

    it('is what the settled map shows for a hovered verse', () => {
      const verses = [
        createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
        createVerse({ book: 'Isaiah', chapter: 42, verse: 5 }),
        createVerse({ book: 'Genesis', chapter: 7, verse: 1 }),
      ];
      const settings = haftarahOverlay.settings;

      const settledFor = (hovered: TanakhLayout | null) =>
        toolsPicture(
          { overlay: { tool: haftarahOverlay.overlay, settings, data: DATA }, search: null },
          verses,
          { hovered, pinned: null },
          getDefaultColor,
        ).colors;
      const settled = settledFor(verses[0]);

      expect(settled).toEqual(
        haftarahOverlay.overlay.pictureFor({
          items: verses,
          settings,
          data: DATA,
          focus: { hovered: verses[0], pinned: null },
        }).colors,
      );
      expect(settled).not.toEqual(settledFor(null));
    });

    it('treats a hovered verse outside every reading the same as no hover', () => {
      const items = [createVerse({ book: 'Genesis', chapter: 1, verse: 1 })];
      const outsideEveryReading = createVerse({ book: 'Psalms', chapter: 1, verse: 1 });
      const settings = haftarahOverlay.fromUrl({ custom: 'ashkenazi' });

      const noHover = haftarahOverlay.overlay.pictureFor({
        items,
        settings,
        data: DATA,
        focus: { hovered: null, pinned: null },
      }).colors;
      const irrelevantHover = haftarahOverlay.overlay.pictureFor({
        items,
        settings,
        data: DATA,
        focus: { hovered: outsideEveryReading, pinned: null },
      }).colors;

      expect(irrelevantHover).toEqual(noHover);
    });
  });
});
