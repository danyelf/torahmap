// What one article cites, and what cites it: the article pinned, else the one under the pointer, else
// the one in the link. With none in the link, Article 6 introduces the view until the pointer first
// rests on a square.

import { entersBox, type Pointer, SQUARE_GAP, squareCenter } from '@torahmap/engine';
import type { UrlParamSpec } from '@torahmap/link';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import type { Focus, Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { optional } from '@torahmap/kit/data/files.ts';
import { needsDrawing } from '@torahmap/kit/panel/needsDrawing.ts';
import { placeList } from '@torahmap/kit/panel/placeList.ts';
import { hex, memoByValue, type Color } from '@torahmap/utils';
import { REFS_FILE, TEXTS_FILE, type ActRef, type ActTexts } from '../data.ts';
import { actRef, layerOf, ownerOf } from '../ids.ts';
import type { ActItem } from '../layout.ts';

// For the map's dark ground: the article bright, what it does not touch dim.
export const QUIET = hex('#3a3f46');
export const FOCUS = hex('#f5f7fa');
export const CITES = hex('#1b9e77');
export const CITED_BY = hex('#c2257a');

export interface ReferenceSettings {
  readonly article: string;
  // Whether `article` is the introduction, which the link leaves out and a hover clears.
  readonly intro?: boolean;
}

const INTRO: ReferenceSettings = { article: '6', intro: true };
export interface ReferenceData {
  refs: readonly ActRef[];
  texts: ActTexts | null;
}

export const REFERENCE_PARAMS = [
  { key: 'article', kind: 'text' },
] as const satisfies readonly UrlParamSpec[];

/** Whether `unit` is `target` or inside it: "5(1)(h)" is inside "5(1)" and "5". */
const inside = (unit: string, target: string): boolean =>
  unit === target || unit.startsWith(`${target}(`);

/** The article or annex whose references a focus on `item` shows; null for a recital or nothing. */
const targetOf = (item: ActItem | null): string | null =>
  item && layerOf(item.id) !== 'recital' ? ownerOf(item.id) : null;

const targetChanged = (before: ActItem | null, after: ActItem | null): boolean =>
  targetOf(before) !== targetOf(after);

const focusedOn = ({ pinned, hovered }: Focus<ActItem>, { article }: ReferenceSettings): string =>
  targetOf(pinned) ?? targetOf(hovered) ?? article;

export const referencesOverlay: Overlay<ActItem, ReferenceSettings, ReferenceData> = {
  id: 'references',
  name: 'What points here',
  description:
    'Point at or click an article: it shows white, what it cites in green, and what cites it in magenta.',
  data: { refs: REFS_FILE, texts: optional(TEXTS_FILE) },
  urlParams: REFERENCE_PARAMS,
  settingsFromUrl: (params) => (params.article ? { article: params.article } : INTRO),
  settingsToUrl: ({ article, intro }): Record<string, string> =>
    article && !intro ? { article } : {},
  settingsOnHover: (_item, settings) => (settings.intro ? { article: '' } : settings),

  pictureFor: ({ items, settings, data, focus }) => ({
    colors: colorsOf(items, focusedOn(focus, settings), data),
  }),
  hoverChangesPicture: targetChanged,
  pinChangesPicture: targetChanged,

  pointersFor: ({ items, data }) => referencePointers(items)(data).pointers,
  grownPointersFor: ({ items, settings, data, focus }) => {
    const target = focusedOn(focus, settings);
    return (referencePointers(items)(data).grows.get(target) ?? []).map((index) => ({
      index,
      opacity: 1,
    }));
  },

  renderFocus(container, hovered, pinned, settings, data, travelTo) {
    const target = focusedOn({ hovered, pinned }, settings);
    if (!needsDrawing(container, [target, data, travelTo])) return;
    const name = unitName(target);
    // Until the texts land, a whole article or annex has no square to go to.
    const first = firstSquares(Object.keys(data.texts ?? {}).sort(actOrder));
    const list = (heading: string, units: string[]) =>
      units.length
        ? [
            placeList(
              `${heading} (${units.length})`,
              units.map((unit) => ({
                id: first.get(unit) ?? unit,
                ref: unitName(unit),
                quote: data.texts?.[unit] ?? '',
              })),
              travelTo,
            ),
          ]
        : [];
    const { cites, citedBy } = referencesOf(target, data.refs);
    container.replaceChildren(
      ...list(`What ${name} cites`, cites),
      ...list(`What cites ${name}`, citedBy),
    );
  },

  renderLegend(container) {
    container.replaceChildren(
      ...swatchList([
        { color: FOCUS, name: 'The article pointed at' },
        { color: CITES, name: 'What it cites' },
        { color: CITED_BY, name: 'What cites it' },
      ]),
    );
  },
};

/** A unit as readers cite it: "Annex III", "Article 6", "Article 5(1)(h)". */
const unitName = (unit: string): string => (unit.startsWith('Annex') ? unit : actRef(unit));

const actOrder = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

/**
 * The square a reference to each unit ends at, from square ids in the Act's order: the unit's
 * first, so a whole article's or annex's line ends where its number is written. "5(1)(h)" is a
 * square of "5(1)(h)", "5(1)" and "5".
 */
function firstSquares(ids: readonly string[]): Map<string, string> {
  const first = new Map<string, string>();
  for (const id of ids) {
    if (layerOf(id) === 'recital') continue;
    const parts = [...id.matchAll(/\(/g)].map((m) => id.slice(0, m.index));
    for (const unit of [ownerOf(id), ...parts, id]) {
      if (!first.has(unit)) first.set(unit, id);
    }
  }
  return first;
}

// How deep an arc between two rows of one article bows, against the usual slight bow: deep enough
// that a short one shows as a loop beside the article.
const ROW_ARC_BOW = 3;
// Map units left of an article's squares that its arcs start and end.
const ROW_ARC_INSET = 1;

type Box = { left: number; top: number; right: number; bottom: number };

/** The box around each article's and annex's squares, in map units. */
function boxes(items: ActItem[]): Map<string, Box> {
  const all = new Map<string, Box>();
  for (const item of items) {
    if (item.layer === 'recital') continue;
    const owner = ownerOf(item.id);
    const [right, bottom] = [
      item.x + (item.width ?? item.size) - SQUARE_GAP,
      item.y + item.size - SQUARE_GAP,
    ];
    const box = all.get(owner) ?? { left: item.x, top: item.y, right, bottom };
    all.set(owner, {
      left: Math.min(box.left, item.x),
      top: Math.min(box.top, item.y),
      right: Math.max(box.right, right),
      bottom: Math.max(box.bottom, bottom),
    });
  }
  return all;
}

/**
 * The lines for every article and annex, each shown only while grown, and which of them each one
 * grows. Every line grows from the square that cites to the one cited. A reference to another
 * article draws the same curve for either article, in the far end's legend color. Near the
 * focused article, where they would crowd, a line out of it fades in and a line into it stops short
 * of the article's box, in an arrowhead. References inside one article draw a white arc on its left
 * from row to row, arrowhead at the cited row.
 */
const referencePointers = memoByValue((items: ActItem[]) =>
  memoByValue(({ refs }: ReferenceData) => {
    const first = firstSquares(items.map(({ id }) => id));
    const byId = new Map(items.map((item) => [item.id, item]));
    const square = (unit: string) => byId.get(first.get(unit)!)!;
    const known = refs.filter(([f, t]) => first.has(f) && first.has(t));
    const between = known.filter(([f, t]) => ownerOf(f) !== ownerOf(t));
    const pointers: Pointer[] = [];
    const grows = new Map<string, number[]>();
    const add = (owner: string, pointer: Pointer) => {
      grows.set(owner, [...(grows.get(owner) ?? []), pointers.length]);
      pointers.push({ ...pointer, reach: 1 });
    };
    const center = (unit: string) => squareCenter(square(unit));
    const box = boxes(items);
    for (const [citing, cited] of between) {
      const line = { from: center(citing), to: center(cited), bow: 1 };
      add(ownerOf(citing), { ...line, color: CITES, fadesIn: true });
      const into: Pointer = { ...line, color: CITED_BY, stopsShort: true, arrowAtEnd: true };
      add(ownerOf(cited), { ...into, entersEndAt: entersBox(into, box.get(ownerOf(cited))!) });
    }
    const arcs = new Set<string>();
    for (const [citing, cited] of known) {
      const owner = ownerOf(citing);
      if (owner !== ownerOf(cited)) continue;
      const [from, to] = [square(citing).y, square(cited).y];
      if (from === to || arcs.has(`${owner} ${from} ${to}`)) continue;
      arcs.add(`${owner} ${from} ${to}`);
      const x = box.get(owner)!.left - ROW_ARC_INSET;
      add(owner, {
        from: { x, y: center(citing).y },
        to: { x, y: center(cited).y },
        color: FOCUS,
        bow: from < to ? -ROW_ARC_BOW : ROW_ARC_BOW,
        arrowAtEnd: true,
      });
    }
    return { pointers, grows };
  }),
);

/** What `target` cites outside itself, and the squares outside it that cite it, in the Act's order. */
function referencesOf(target: string, refs: readonly ActRef[]) {
  const sorted = (units: string[]) => [...new Set(units)].sort(actOrder);
  const across = refs.filter(([f, t]) => (ownerOf(f) === target) !== (ownerOf(t) === target));
  return {
    cites: sorted(across.filter(([f]) => ownerOf(f) === target).map(([, t]) => t)),
    citedBy: sorted(across.filter(([, t]) => ownerOf(t) === target).map(([f]) => f)),
  };
}

function colorsOf(items: ActItem[], focus: string, { refs }: ReferenceData): Color[] {
  if (!focus) return items.map(() => QUIET);

  const mine = (unit: string) => ownerOf(unit) === focus;
  const cites = new Set(refs.filter(([f, t]) => mine(f) && !mine(t)).map(([, t]) => t));
  const citedBy = new Set(refs.filter(([f, t]) => mine(t) && !mine(f)).map(([f]) => f));
  return items.map((item) => {
    if (item.layer === 'recital') return QUIET;
    if (mine(item.id)) return FOCUS;
    if (item.layer === 'annex') return cites.has(ownerOf(item.id)) ? CITES : QUIET;
    if ([...cites].some((t) => inside(item.id, t))) return CITES;
    // A citing unit marks itself, and a list's lead-in marks the list when its points cite.
    if ([...citedBy].some((f) => inside(item.id, f) || (item.lead && inside(f, item.id)))) {
      return CITED_BY;
    }
    return QUIET;
  });
}
