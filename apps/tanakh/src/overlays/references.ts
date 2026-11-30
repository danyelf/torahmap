import { MAP_BACKGROUND } from '@torahmap/engine';
import {
  type Color,
  type ColorStop,
  colorToCss,
  hex,
  scale,
  LOG,
  memoByValueAndKey,
} from '@torahmap/utils';
import type { Overlay, UrlParamValues } from '@torahmap/shell/overlays/types.ts';
import type { TanakhIdentity } from '../types.ts';
import { axisStrip, legendCaption, renderAxisWithZero } from './legend.ts';
import { CONTROL } from '@torahmap/shell/panel.ts';
import { swatchList } from '@torahmap/shell/overlays/swatchList.ts';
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

/** What a category counts, for the categories whose name does not say. */
const CAPTIONS: Record<string, string> = {
  'Commentary': 'Commentaries written on this verse.',
  'Quoting Commentary':
    'Commentaries that quote this verse while explaining another passage, as Abarbanel on ' +
    'Amos 1:11 quotes Genesis 49:28.',
};

/** Names too wide for the map's one-line legend card. */
const SHORT_NAMES: Record<string, string> = { 'Quoting Commentary': 'Quoting' };

// Link counts from Sefaria
interface VerseReferences {
  total: number;
  categories: Record<string, number>;
  /** Which of `COMMENTATORS` comment on the verse; absent when none do. */
  commentators?: string[];
  /** Each of `COMMENTATORS` citing the verse while writing on another; absent when none do. */
  citedBy?: Record<string, Citations>;
}

interface Citations {
  /** Passages citing the verse. */
  count: number;
  /** The title Sefaria's panel gives the text with the most of them. */
  text: string;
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

// ColorBrewer's Set2. Each pair is two of its colors that sit well together
// in a square split between them.
const TEAL = hex('#66c2a5');
const ORANGE = hex('#fc8d62');
const BLUE = hex('#8da0cb');
const PINK = hex('#e78ac3');
const LIME = hex('#a6d854');

/** Where each commentator comments on a verse, and where they cite it while writing on another. */
const COMMENTATOR_COLORS: Record<Commentator, { comments: Color; cites: Color }> = {
  'Rashi': { comments: TEAL, cites: ORANGE },
  'Ramban': { comments: ORANGE, cites: BLUE },
  'Ibn Ezra': { comments: BLUE, cites: LIME },
  'Radak': { comments: PINK, cites: TEAL },
  'Abarbanel': { comments: LIME, cites: PINK },
};

/**
 * Each commentator's years and the first sentence of the description on Sefaria's topic page,
 * both as Sefaria gives them.
 */
const COMMENTATOR_BIOS: Record<Commentator, { years: string; bio: string }> = {
  'Rashi': {
    years: '1040–1105',
    bio:
      'Rabbi Shlomo ben Yitzchak, best known by the acronym "Rashi," was an influential medieval ' +
      'Torah and Talmud commentator.',
  },
  'Ramban': {
    years: '1194–1270',
    bio:
      'Moshe ben Nachman, also known as Ramban, was a leading Torah scholar of the middle ages ' +
      'who authored commentaries on Torah and the Talmud.',
  },
  'Ibn Ezra': {
    years: '1089–1164',
    bio:
      'Avraham ben Meir ibn Ezra, better known simply as Ibn Ezra, was a medieval Spanish Torah ' +
      'commentator, poet, philosopher, and grammarian.',
  },
  'Radak': {
    years: '1160–1235',
    bio:
      'David Kimchi (Radak) was a Provencal rabbi, biblical commentator, grammarian and ' +
      'philosopher, born to a family of grammarians and commentators.',
  },
  'Abarbanel': {
    years: '1437–1508',
    bio:
      'Don Isaac Abarbanel, often referred to simply as Abarbanel, was a Bible commentator, ' +
      'philosopher, apologist, financier and statesman.',
  },
};

function commentatorCaption(name: Commentator): string {
  const { years, bio } = COMMENTATOR_BIOS[name];
  return `<b>${years}.</b> ${bio}`;
}

function roleOf(entry: VerseReferences | undefined, name: Commentator) {
  return {
    comments: entry?.commentators?.includes(name) ?? false,
    cites: entry?.citedBy?.[name],
  };
}

const places = (count: number) => `${count} place${count === 1 ? '' : 's'}`;

function commentatorColorAt(
  entry: VerseReferences | undefined,
  commentator: Commentator,
): Color | Color[] {
  const colors = COMMENTATOR_COLORS[commentator];
  const { comments, cites } = roleOf(entry, commentator);
  const shown = [...(comments ? [colors.comments] : []), ...(cites ? [colors.cites] : [])];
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
      const colors = COMMENTATOR_COLORS[settings.category];
      container.replaceChildren(
        ...swatchList([
          { color: colors.comments, name: `${settings.category} comments` },
          { color: colors.cites, name: 'Cites it' },
          { color: NEVER_LINKED, name: 'Neither' },
        ]),
      );
      container.insertAdjacentHTML(
        'beforeend',
        legendCaption(commentatorCaption(settings.category)),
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

    const caption = CAPTIONS[settings.category];
    container.innerHTML =
      renderAxisWithZero(NEVER_LINKED, linkScale, ticks) + (caption ? legendCaption(caption) : '');
  },

  summary(settings, data) {
    if (isCommentator(settings.category)) {
      const colors = COMMENTATOR_COLORS[settings.category];
      return {
        detail: settings.category,
        colors: [colorToCss(colors.comments), colorToCss(colors.cites)],
      };
    }
    return {
      detail:
        settings.category === 'total'
          ? undefined
          : (SHORT_NAMES[settings.category] ?? settings.category),
      strip: axisStrip(scaleFor(data, settings.category).scale, ['few', 'many']),
    };
  },

  getHoverInfo(verse, settings, data) {
    const entry = entryAt(data, verse);
    if (!entry) return null;
    if (isCommentator(settings.category)) {
      const name = settings.category;
      const { comments, cites } = roleOf(entry, name);
      if (comments && cites) return `${name}: comments; cites in ${places(cites.count)}`;
      if (comments) return `${name}: comments`;
      if (cites) return `${name}: cites in ${places(cites.count)}`;
      return `${name}: none`;
    }
    const count = countIn(entry, settings.category);
    const counted =
      count === 0
        ? 'no references'
        : `${count.toLocaleString()} reference${count === 1 ? '' : 's'}`;
    if (settings.category === 'total') return counted;
    return `${counted} in ${WHERE[settings.category] ?? settings.category}`;
  },

  // Sefaria files a citation under the citing text, in its Quoting Commentary group.
  getSefariaConnectionParam(verse, settings, data) {
    if (settings.category === 'total') return null;
    if (!isCommentator(settings.category)) return settings.category;
    const { comments, cites } = roleOf(entryAt(data, verse), settings.category);
    return cites && !comments ? `${cites.text}|Quoting` : settings.category;
  },
};
