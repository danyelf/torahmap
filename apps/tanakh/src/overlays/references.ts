import { MAP_BACKGROUND } from '@torahmap/engine';
import {
  type Color,
  type ColorStop,
  colorToCss,
  scale,
  LOG,
  memoByValueAndKey,
} from '@torahmap/utils';
import type { Overlay, UrlParamValues } from '@torahmap/shell/overlays/types.ts';
import type { TanakhIdentity } from '../types.ts';
import { axisStrip, legendCaption, renderAxisWithZero } from './legend.ts';
import { CONTROL } from '@torahmap/shell/panel.ts';
import { swatchList } from '@torahmap/shell/overlays/swatchList.ts';
import { TERM_HUES, TERM_PALETTE, paletteColor } from '@torahmap/shell/overlays/palette.ts';
import { REFERENCES, COMMENTATORS } from '@torahmap/overlay-catalog';

const HEATMAP_STOPS: ColorStop[] = [
  { t: 0, color: [0.14, 0.21, 0.33] },
  { t: 0.25, color: [0.1, 0.23, 0.38] },
  { t: 0.5, color: [0.2, 0.43, 0.33] },
  { t: 0.75, color: [0.9, 0.33, 0.13] },
  { t: 1.0, color: [1.0, 0.23, 0.18] },
];

// A verse no one has linked to sits one shade above the background: a hint of
// where the verse is, not a count.
const NEVER_LINKED = MAP_BACKGROUND.map((c) => c + 0.01) as Color;

/** How each category reads after "42 references in …". */
const WHERE: Record<string, string> = {
  'Commentary': 'commentaries',
  'Quoting Commentary': 'quoting commentaries',
  'Talmud': 'the Talmud',
  'Midrash': 'midrash',
  'Mishnah': 'the Mishnah',
  'Tosefta': 'the Tosefta',
  'Halakhah': 'works of halakhah',
  'Responsa': 'responsa',
  'Jewish Thought': 'Jewish thought',
  'Kabbalah': 'Kabbalah',
  'Chasidut': 'Chasidut',
  'Musar': 'Musar',
  'Liturgy': 'the liturgy',
  'Second Temple': 'Second Temple texts',
};

// Link counts from Sefaria
interface VerseReferences {
  total: number;
  categories: Record<string, number>;
  /** Which of `COMMENTATORS` comment on the verse; absent when none do. */
  commentators?: string[];
  /** Which of `COMMENTATORS` cite the verse while writing on another; absent when none do. */
  citedBy?: string[];
}

/** { [book]: { [chapter]: { [verse]: VerseReferences } } } */
export type ReferenceCounts = Record<string, Record<string, Record<string, VerseReferences>>>;

export interface ReferencesData {
  counts: ReferenceCounts;
}

export interface ReferencesSettings {
  readonly category: string;
}

type Commentator = (typeof COMMENTATORS)[number];

function isCommentator(category: string): category is Commentator {
  return (COMMENTATORS as readonly string[]).includes(category);
}

/**
 * Each commentator draws in a search term's color where they comment on a verse, and in the hue
 * a step round from it where they cite the verse while writing on another: different enough to
 * tell apart, near enough to sit well beside it in a square split between the two.
 */
function commentatorColors(commentator: Commentator): { comments: Color; cites: Color } {
  const place = COMMENTATORS.indexOf(commentator);
  return { comments: TERM_PALETTE[place], cites: paletteColor((TERM_HUES[place] + 60) % 360) };
}

function commentatorColorAt(
  entry: VerseReferences | undefined,
  commentator: Commentator,
): Color | Color[] {
  const colors = commentatorColors(commentator);
  const shown = [
    ...(entry?.commentators?.includes(commentator) ? [colors.comments] : []),
    ...(entry?.citedBy?.includes(commentator) ? [colors.cites] : []),
  ];
  if (shown.length === 0) return NEVER_LINKED;
  return shown.length === 1 ? shown[0] : shown;
}

function countIn(entry: VerseReferences | undefined, category: string): number {
  if (!entry) return 0;
  if (category === 'total') return entry.total;
  return entry.categories[category] || 0;
}

function entryAt(data: ReferencesData, verse: TanakhIdentity): VerseReferences | undefined {
  return data.counts[verse.book]?.[String(verse.chapter)]?.[String(verse.verse)];
}

// Each category's highest count and color scale, worked out once per data value. The scale
// starts at 1: zero is drawn apart, as `NEVER_LINKED`.
const scaleFor = memoByValueAndKey((data: ReferencesData, category: string) => {
  let max = 0;
  for (const chapters of Object.values(data.counts)) {
    for (const verses of Object.values(chapters)) {
      for (const entry of Object.values(verses)) max = Math.max(max, countIn(entry, category));
    }
  }
  return { max, scale: scale(1, max, LOG, HEATMAP_STOPS) };
});

function referencesColorAt(
  data: ReferencesData,
  verse: TanakhIdentity,
  category: string,
): Color | Color[] | null {
  const entry = entryAt(data, verse);
  if (isCommentator(category)) return commentatorColorAt(entry, category);
  const count = countIn(entry, category);
  if (count === 0) return NEVER_LINKED;
  return scaleFor(data, category).scale.colorOf(count);
}

export const referencesOverlay: Overlay<TanakhIdentity, ReferencesSettings, ReferencesData> = {
  ...REFERENCES,
  credits: [
    {
      source: 'Sefaria link exports',
      url: 'https://github.com/Sefaria/Sefaria-Export',
      collected: 'November 2026',
    },
  ],
  data: { counts: 'overlays/commentary/counts.json' },

  colorsFor({ items, settings, data }) {
    return items.map((item) => referencesColorAt(data, item, settings.category));
  },

  settingsFromUrl(params: UrlParamValues<typeof REFERENCES.urlParams>): ReferencesSettings {
    return { category: params.category };
  },

  settingsToUrl(settings: ReferencesSettings): Record<string, string> {
    return { category: settings.category };
  },

  renderControls(container, settings, onChange) {
    let select = container.querySelector<HTMLSelectElement>('#category-select');
    if (!select) {
      const wrapper = document.createElement('div');
      wrapper.className = 'references-controls';
      wrapper.innerHTML = `
        <label for="category-select">Category:</label>
        <select id="category-select" class="${CONTROL.select}">
          <option value="total">All linked texts</option>
          <optgroup label="Verse commentary">
            <option value="Commentary">Commentary</option>
            <option value="Quoting Commentary">Quoting Commentary</option>
          </optgroup>
          <optgroup label="Commentators">
            ${COMMENTATORS.map((name) => `<option value="${name}">${name}</option>`).join('')}
          </optgroup>
          <optgroup label="Rabbinic">
            <option value="Talmud">Talmud</option>
            <option value="Midrash">Midrash</option>
            <option value="Mishnah">Mishnah</option>
            <option value="Tosefta">Tosefta</option>
          </optgroup>
          <optgroup label="Law, thought and practice">
            <option value="Halakhah">Halakhah</option>
            <option value="Responsa">Responsa</option>
            <option value="Jewish Thought">Jewish Thought</option>
            <option value="Kabbalah">Kabbalah</option>
            <option value="Chasidut">Chasidut</option>
            <option value="Musar">Musar</option>
            <option value="Liturgy">Liturgy</option>
            <option value="Second Temple">Second Temple</option>
          </optgroup>
        </select>
      `;
      container.appendChild(wrapper);

      select = wrapper.querySelector('select')!;
      select.addEventListener('change', () => {
        const category = select!.value;
        onChange((current) => ({ ...current, category }));
      });
    }
    select.value = settings.category;
  },

  renderLegend(container, settings, data) {
    if (!data) {
      container.innerHTML = '';
      return;
    }
    if (isCommentator(settings.category)) {
      const colors = commentatorColors(settings.category);
      container.replaceChildren(
        ...swatchList([
          { color: colors.comments, name: `${settings.category} comments` },
          { color: colors.cites, name: 'Cites it in passing' },
          { color: NEVER_LINKED, name: 'Neither' },
        ]),
      );
      container.insertAdjacentHTML(
        'beforeend',
        legendCaption('A verse they do both is split corner to corner'),
      );
      return;
    }
    const { max: maxValue, scale: linkScale } = scaleFor(data, settings.category);

    const ticks: number[] = [];
    for (let value = 1; value <= maxValue; value *= 10) {
      ticks.push(value);
    }
    if (ticks[ticks.length - 1] < maxValue) {
      ticks.push(maxValue);
    }

    container.innerHTML = renderAxisWithZero(NEVER_LINKED, linkScale, ticks);
  },

  summary(settings, data) {
    if (isCommentator(settings.category)) {
      const colors = commentatorColors(settings.category);
      return {
        detail: settings.category,
        colors: [colorToCss(colors.comments), colorToCss(colors.cites)],
      };
    }
    return {
      detail: settings.category === 'total' ? undefined : settings.category,
      strip: axisStrip(scaleFor(data, settings.category).scale, ['few', 'many']),
    };
  },

  getHoverInfo(verse, settings, data) {
    const entry = entryAt(data, verse);
    if (!entry) return null;
    if (isCommentator(settings.category)) {
      const name = settings.category;
      const comments = entry.commentators?.includes(name);
      const cites = entry.citedBy?.includes(name);
      if (comments && cites) return `${name} comments here and cites this in passing`;
      if (comments) return `${name} comments here`;
      if (cites) return `${name} cites this in passing`;
      return `no comment by ${name}`;
    }
    const count = countIn(entry, settings.category);
    const counted =
      count === 0
        ? 'no references'
        : `${count.toLocaleString()} reference${count === 1 ? '' : 's'}`;
    if (settings.category === 'total') return counted;
    return `${counted} in ${WHERE[settings.category] ?? settings.category}`;
  },

  getSefariaConnectionParam(settings) {
    return settings.category === 'total' ? null : settings.category;
  },
};
