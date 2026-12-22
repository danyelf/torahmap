import {
  type GrownPointer,
  MAP_BACKGROUND,
  type Pointer,
  bowStraying,
  brightenBands,
  squareCenter,
} from '@torahmap/engine';
import {
  type Color,
  type ColorStop,
  brighten,
  colorToCss,
  hex,
  interpolateGradient,
  scale,
  LOG,
  memoByValue,
  memoByValueAndKey,
} from '@torahmap/utils';
import {
  apart,
  type Focus,
  type Overlay,
  type UrlParamValues,
} from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { type Row, citationsOf, hasLines, rowsOf } from './references/citations.ts';
import type { ReferencesData, VerseReferences } from './references/data.ts';
import './references.css';
import { axisStrip, legendCaption, renderAxis, renderAxisWithZero } from './legend.ts';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { needsDrawing } from '@torahmap/kit/panel/needsDrawing.ts';
import { UNFOCUSED_BRIGHTNESS } from './unfocused.ts';
import { STUB_LENGTH, stubShare } from './stubs.ts';
import { REFERENCES, COMMENTATORS } from '@torahmap/overlay-catalog';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import collected from '../collected.json';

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
 * The first sentence of each commentator's description on Sefaria's topic page, with the century
 * they were active added after the name.
 */
const COMMENTATOR_BIOS: Record<Commentator, string> = {
  'Rashi':
    'Rabbi Shlomo ben Yitzchak, best known by the acronym "Rashi," 11th C., was an influential ' +
    'medieval Torah and Talmud commentator.',
  'Ramban':
    'Moshe ben Nachman, also known as Ramban, 13th C., was a leading Torah scholar of the middle ' +
    'ages who authored commentaries on Torah and the Talmud.',
  'Ibn Ezra':
    'Avraham ben Meir ibn Ezra, better known simply as Ibn Ezra, 12th C., was a medieval Spanish ' +
    'Torah commentator, poet, philosopher, and grammarian.',
  'Radak':
    'David Kimchi (Radak), 12th C., was a Provencal rabbi, biblical commentator, grammarian and ' +
    'philosopher, born to a family of grammarians and commentators.',
  'Abarbanel':
    'Don Isaac Abarbanel, often referred to simply as Abarbanel, 15th C., was a Bible ' +
    'commentator, philosopher, apologist, financier and statesman.',
};

function roleOf(entry: VerseReferences | undefined, name: Commentator) {
  return {
    comments: entry?.commentators?.includes(name) ?? false,
    cites: entry?.citedBy?.[name],
  };
}

/** Where the commentator cites a verse from: "Exodus 2:2 and Exodus 18:3", "Exodus 2:2 and 4 other verses". */
function citedOn(rows: Row[]): string {
  if (rows.length <= 2) return rows.map(({ place }) => place).join(' and ');
  const kind = rows.slice(1).every(({ verse }) => verse) ? 'verses' : 'places';
  return `${rows[0].place} and ${rows.length - 1} other ${kind}`;
}

/** The comments citing a verse, and the verses a comment on it cites, of the hovered else the pinned one. */
function focusedCitations(data: ReferencesData, name: Commentator, focus: Focus<TanakhIdentity>) {
  const citations = citationsOf(data, name);
  const { byCited, byComment } = citations;
  const verse = [focus.hovered, focus.pinned].find((v) => v && hasLines(citations, v.id));
  if (!verse) return null;
  return {
    verse,
    sources: rowsOf(byCited.get(verse.id) ?? [], 'comment'),
    cited: rowsOf(byComment.get(verse.id) ?? [], 'cited'),
  };
}

/** The verses at the far ends of the focused verse's lines, by why each is there. */
function farEnds({ verse, sources, cited }: NonNullable<ReturnType<typeof focusedCitations>>) {
  const ids = (rows: Row[]) =>
    new Set(rows.flatMap((row) => (row.verse && row.verse !== verse.id ? [row.verse] : [])));
  return { sources: ids(sources), cited: ids(cited) };
}

/** Whether moving from `before` to `after` changes which verse grows its lines. */
function citationsDiffer(
  before: TanakhLayout | null,
  after: TanakhLayout | null,
  { category }: ReferencesSettings,
  data: ReferencesData,
): boolean {
  if (!isCommentator(category)) return false;
  const citations = citationsOf(data, category);
  const linked = (v: TanakhLayout | null) => (v && hasLines(citations, v.id) ? v.id : null);
  return linked(before) !== linked(after);
}

const pairKey = (from: string, to: string) => `${from} ${to}`;

// A verse with more lines than this is busy: the lines to the verses its comment cites fade out
// toward it, where they pile up.
const BUSY_LINES = 10;

// How far a line bows at least, in map units: a line to the verse next door would otherwise hide
// on the two squares, so it loops out into the gap between rows.
const LEAST_BOW = 4.5;

/**
 * The pointers between each cited verse and every verse it is cited on. `at` holds where each pair's
 * three sit, by the cited verse, then the comment; `stubs` holds each verse's pointers at rest. The cited
 * verse's stub is its own pointer, never grown: the engine grows a line from its start.
 */
const citationPointers = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((data: ReferencesData, name: Commentator) => {
    const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));
    const { comments, cites } = COMMENTATOR_COLORS[name];
    const shown = { reach: 1, arrowAtEnd: true } as const;
    const pairs: [cited: string, comment: string][] = [];
    for (const [cited, citations] of citationsOf(data, name).byCited) {
      for (const verse of new Set(citations.map(({ comment }) => comment.verse))) {
        if (verse && verse !== cited) pairs.push([cited, verse]);
      }
    }
    const lines = new Map<string, number>();
    for (const ends of pairs) for (const id of ends) lines.set(id, (lines.get(id) ?? 0) + 1);
    const stubLength = (id: string) => STUB_LENGTH * stubShare(lines.get(id)!);
    const pointers: Pointer[] = [];
    const at = new Map<string, number>();
    const stubs = new Map<string, number[]>();
    const addStub = (id: string) => stubs.set(id, (stubs.get(id) ?? []).concat(pointers.length));
    for (const [cited, comment] of pairs) {
      const from = centers.get(comment);
      const to = centers.get(cited);
      if (!from || !to) continue;
      const bow = bowStraying({ from, to }, LEAST_BOW);
      at.set(pairKey(cited, comment), pointers.length);
      pointers.push({ ...shown, from, to, bow, color: cites });
      addStub(comment);
      pointers.push({
        ...shown,
        from,
        to,
        bow,
        length: stubLength(comment),
        color: comments,
        fadesAtStart: lines.get(comment)! > BUSY_LINES,
      });
      addStub(cited);
      pointers.push({ from: to, to: from, bow: -bow, length: stubLength(cited), color: cites });
    }
    return { pointers, at, stubs };
  }),
);

function grownCitationPointers(
  items: TanakhLayout[],
  data: ReferencesData,
  name: Commentator,
  focus: Focus<TanakhIdentity>,
): GrownPointer[] {
  const found = focusedCitations(data, name, focus);
  if (!found) return [];
  const { at } = citationPointers(items)(data, name);
  const focused = found.verse.id;
  // Focused on the cited verse, the pair's line grows; on the comment, the comment's stub after it.
  const grown = (rows: Row[], key: (verse: string) => string, offset: number) =>
    rows.flatMap(({ verse }) => {
      const index = verse ? at.get(key(verse)) : undefined;
      return index === undefined ? [] : [{ index: index + offset, opacity: 1 }];
    });
  return [
    ...grown(found.sources, (verse) => pairKey(focused, verse), 0),
    ...grown(found.cited, (verse) => pairKey(verse, focused), 1),
  ];
}

/** The stubs of the verses at the far ends of the focused verse's lines, which stay bright. */
function farStubs(
  items: TanakhLayout[],
  data: ReferencesData,
  name: Commentator,
  focus: Focus<TanakhIdentity>,
): number[] {
  const found = focusedCitations(data, name, focus);
  if (!found) return [];
  const { stubs } = citationPointers(items)(data, name);
  const { sources, cited } = farEnds(found);
  return [...new Set([...sources, ...cited])].flatMap((verse) => stubs.get(verse) ?? []);
}

/** A heading and a row per verse, which travels there, with a link to each work's comment on Sefaria. */
function citationList(heading: string, rows: Row[], travelTo: (id: string) => void): HTMLElement {
  const list = document.createElement('div');
  list.className = 'citation-list';
  const title = document.createElement('p');
  title.textContent = heading;
  const scroller = document.createElement('div');
  scroller.className = 'citation-rows';
  list.append(title, scroller);
  for (const { place, verse, works } of rows) {
    const row = document.createElement('div');
    row.className = 'citation-row';
    const at = document.createElement(verse ? 'button' : 'span');
    at.className = 'citation-place';
    at.textContent = place;
    if (verse) {
      (at as HTMLButtonElement).type = 'button';
      at.addEventListener('click', () => travelTo(verse));
    }
    const links = works.map(({ work, url }) => {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = work;
      return link;
    });
    row.append(at, ...links);
    scroller.append(row);
  }
  return list;
}

/** The highest `count` of any verse. */
function highest(data: ReferencesData, count: (entry: VerseReferences) => number): number {
  let max = 0;
  for (const chapters of Object.values(data.counts)) {
    for (const verses of Object.values(chapters)) {
      for (const entry of Object.values(verses)) max = Math.max(max, count(entry));
    }
  }
  return max;
}

// How dim the cited color starts, for a verse cited in one comment, as a share of the way from the
// background to the full color.
const CITED_ONCE = 0.4;

/** The cited color from dim, for a verse cited in one comment, to full, for the most cited verse. */
const citedScaleFor = memoByValueAndKey((data: ReferencesData, name: Commentator) => {
  const max = Math.max(
    1,
    highest(data, (entry) => entry.citedBy?.[name]?.from.length ?? 0),
  );
  const full = COMMENTATOR_COLORS[name].cites;
  const once = interpolateGradient(CITED_ONCE, [
    { t: 0, color: MAP_BACKGROUND },
    { t: 1, color: full },
  ]);
  return {
    max,
    scale: scale(1, max, LOG, [
      { t: 0, color: once },
      { t: 1, color: full },
    ]),
  };
});

/** A verse's color for the commentator; the bands for a role `bright` leaves out are dimmed. */
function commentatorColorAt(
  data: ReferencesData,
  entry: VerseReferences | undefined,
  commentator: Commentator,
  bright = { comments: true, cites: true },
): Color | Color[] {
  const colors = COMMENTATOR_COLORS[commentator];
  const { comments, cites } = roleOf(entry, commentator);
  const shade = (color: Color, on: boolean) => (on ? color : brighten(color, UNFOCUSED_BRIGHTNESS));
  const cited = cites && citedScaleFor(data, commentator).scale.colorOf(cites.from.length);
  const shown = [
    ...(comments ? [shade(colors.comments, bright.comments)] : []),
    ...(cited ? [shade(cited, bright.cites)] : []),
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
  const max = highest(data, (entry) => countIn(entry, category));
  return { max, scale: scale(1, max, LOG, HEATMAP_STOPS) };
});

function referencesColorAt(
  data: ReferencesData,
  verse: TanakhIdentity,
  category: string,
): Color | Color[] | null {
  const entry = entryAt(data, verse);
  if (isCommentator(category)) return commentatorColorAt(data, entry, category);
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
      collected: collectedMonth(collected['sefaria-links']),
    },
  ],
  data: { counts: 'overlays/commentary/counts.json' },

  pictureFor({ items, settings, data, focus }) {
    const name = settings.category;
    const found = isCommentator(name) && focusedCitations(data, name, focus);
    const ends = found && farEnds(found);
    // A verse cited only in its own comment, or in an introduction, grows no line.
    if (!ends || ends.sources.size + ends.cited.size === 0) {
      return { colors: items.map((item) => referencesColorAt(data, item, name)) };
    }
    return {
      colors: items.map((item) => {
        const entry = entryAt(data, item);
        if (item.id === found.verse.id) return commentatorColorAt(data, entry, name);
        // A verse at a line's far end keeps bright the half of its square for why it is there, or
        // the whole of it when the data does not count the comment there.
        const comments = ends.sources.has(item.id);
        const uncounted = comments && !roleOf(entry, name).comments;
        const bright = { comments, cites: ends.cited.has(item.id) || uncounted };
        if (bright.comments || bright.cites) return commentatorColorAt(data, entry, name, bright);
        return brightenBands(commentatorColorAt(data, entry, name), UNFOCUSED_BRIGHTNESS);
      }),
    };
  },

  brightPointersFor({ items, settings, data, focus }) {
    if (!isCommentator(settings.category)) return [];
    return farStubs(items, data, settings.category, focus);
  },

  pointersFor({ items, settings, data }) {
    if (!isCommentator(settings.category)) return [];
    return citationPointers(items)(data, settings.category).pointers;
  },

  grownPointersFor({ items, settings, data, focus }) {
    if (!isCommentator(settings.category)) return [];
    return grownCitationPointers(items, data, settings.category, focus);
  },

  hoverChangesPicture: citationsDiffer,
  pinChangesPicture: citationsDiffer,

  renderFocus(container, hovered, pinned, settings, data, travelTo) {
    const name = settings.category;
    const found = isCommentator(name) && focusedCitations(data, name, { hovered, pinned });
    if (!found) {
      container.replaceChildren();
      return;
    }
    if (!needsDrawing(container, [found.verse.id, name, data, travelTo])) return;
    container.replaceChildren(
      ...(found.sources.length
        ? [citationList(`Where ${name} cites it`, found.sources, travelTo)]
        : []),
      ...(found.cited.length
        ? [citationList(`What ${name} cites here`, found.cited, travelTo)]
        : []),
    );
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
      const cited = citedScaleFor(data, settings.category);
      const [comments, neither] = swatchList([
        { color: colors.comments, name: `${settings.category} comments` },
        { color: NEVER_LINKED, name: 'Neither' },
      ]);
      const citesIt = document.createElement('div');
      citesIt.className = 'legend-row apart cited-scale';
      citesIt.innerHTML =
        '<span>Cites it, in how many comments</span>' + renderAxis(cited.scale, [1, cited.max]);
      container.replaceChildren(comments, citesIt, neither);
      container.insertAdjacentHTML('beforeend', legendCaption(COMMENTATOR_BIOS[settings.category]));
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
        swatches: apart([colorToCss(colors.comments), colorToCss(colors.cites)]),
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
      const { byCited, byComment } = citationsOf(data, name);
      const on = cites && `cites this on ${citedOn(rowsOf(byCited.get(verse.id)!, 'comment'))}`;
      if (!comments) return `${name}: ${on || 'none'}`;
      const others = rowsOf(byComment.get(verse.id) ?? [], 'cited').filter(
        (row) => row.verse !== verse.id,
      ).length;
      const support = others
        ? ` and cites ${others} other verse${others === 1 ? '' : 's'} in support`
        : '';
      return `${name} comments on this verse${support}${on ? `; ${on}` : ''}`;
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
