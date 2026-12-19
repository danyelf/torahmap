// What one article cites, and what cites it: the article pinned, else the one under the pointer, else
// the one typed.

import { type Pointer, squareCenter } from '@torahmap/engine';
import type { UrlParamSpec } from '@torahmap/link';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import type { Focus, Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { optional } from '@torahmap/kit/data/files.ts';
import { needsDrawing, placeList } from '@torahmap/kit/panel/placeList.ts';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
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
}
export interface ReferenceData {
  refs: readonly ActRef[];
  texts: ActTexts | null;
}

export const REFERENCE_PARAMS = [
  { key: 'article', kind: 'text', default: '6' },
] as const satisfies readonly UrlParamSpec[];

/** Whether `unit` is `target` or inside it: "5(1)(h)" is inside "5(1)" and "5". */
const inside = (unit: string, target: string): boolean =>
  unit === target || unit.startsWith(`${target}(`);

/** The article or annex whose references a focus on `item` shows; null for a recital or nothing. */
const targetOf = (item: ActItem | null): string | null =>
  item && layerOf(item.id) !== 'recital' ? ownerOf(item.id) : null;

const focusedOn = ({ pinned, hovered }: Focus<ActItem>, { article }: ReferenceSettings): string =>
  targetOf(pinned) ?? targetOf(hovered) ?? article;

export const referencesOverlay: Overlay<ActItem, ReferenceSettings, ReferenceData> = {
  id: 'references',
  name: 'What points here',
  description:
    'Point at an article, or type one: it shows white, what it cites in green, and what cites it in magenta.',
  data: { refs: REFS_FILE, texts: optional(TEXTS_FILE) },
  urlParams: REFERENCE_PARAMS,
  settingsFromUrl: (params) => ({ article: params.article ?? '6' }),
  settingsToUrl: ({ article }): Record<string, string> => (article === '6' ? {} : { article }),

  pictureFor: ({ items, settings, data, focus }) => ({
    colors: colorsOf(items, focusedOn(focus, settings), data),
  }),
  hoverChangesPicture: (before, after) => targetOf(before) !== targetOf(after),
  pinChangesPicture: (before, after) => targetOf(before) !== targetOf(after),
  settingsOnPin: (item, settings) => ({ article: targetOf(item) ?? settings.article }),

  pointersFor: ({ items, data }) => referencePointers(items)(data).pointers,
  grownPointersFor: ({ items, settings, data, focus }) => {
    const target = focusedOn(focus, settings);
    return (referencePointers(items)(data).from.get(target) ?? []).map((index) => ({
      index,
      opacity: 1,
    }));
  },

  renderFocus(container, hovered, pinned, settings, data, travelTo) {
    const target = focusedOn({ hovered, pinned }, settings);
    if (!needsDrawing(container, [target, data, travelTo])) return;
    const citing = citingUnits(target, data.refs);
    container.replaceChildren(
      ...(citing.length
        ? [
            placeList(
              `What cites ${target.startsWith('Annex') ? target : `Article ${target}`} (${citing.length})`,
              citing.map((id) => ({ id, ref: actRef(id), quote: data.texts?.[id] ?? '' })),
              travelTo,
            ),
          ]
        : []),
    );
  },

  renderControls(container, settings, onChange) {
    let box = container.querySelector<HTMLInputElement>('input');
    if (!box) {
      container.innerHTML = `<label>Article <input class="${CONTROL.input}" type="text" size="6"></label>`;
      box = container.querySelector('input')!;
      box.addEventListener('input', () => onChange(() => ({ article: box!.value.trim() })));
    }
    if (box.value !== settings.article) box.value = settings.article;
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

/**
 * The square a reference to each unit ends at: the unit's first, so a whole article's or annex's
 * line ends where its number is written. "5(1)(h)" is a square of "5(1)(h)", "5(1)" and "5".
 */
function firstSquares(items: ActItem[]): Map<string, ActItem> {
  const first = new Map<string, ActItem>();
  for (const item of items) {
    if (item.layer === 'recital') continue;
    const parts = [...item.id.matchAll(/\(/g)].map((m) => item.id.slice(0, m.index));
    for (const unit of [ownerOf(item.id), ...parts, item.id]) {
      if (!first.has(unit)) first.set(unit, item);
    }
  }
  return first;
}

// An article with more lines than this is busy: the lines into it fade out toward it, where they
// pile up.
const BUSY_LINES = 10;
// How deep an arc between two rows of one article bows, against the usual slight bow: deep enough
// that a short one shows as a loop beside the article.
const ROW_ARC_BOW = 3;
// Map units left of an article's squares that its arcs start and end.
const ROW_ARC_INSET = 1;

/**
 * The lines from every article and annex, each shown only while grown, and which of them start at
 * each. A reference to another article draws a line each way, reaching the far end in that end's
 * legend color and bowing left going from the citing square to the cited one, so it draws one
 * curve from either end; the line into the cited article ends in an arrowhead. References inside
 * one article draw a white arc on its left from row to row, arrowhead at the cited row.
 */
const referencePointers = memoByValue((items: ActItem[]) =>
  memoByValue(({ refs }: ReferenceData) => {
    const first = firstSquares(items);
    const known = refs.filter(([f, t]) => first.has(f) && first.has(t));
    const between = known.filter(([f, t]) => ownerOf(f) !== ownerOf(t));
    const lines = new Map<string, number>();
    for (const ends of between) {
      for (const unit of ends) lines.set(ownerOf(unit), (lines.get(ownerOf(unit)) ?? 0) + 1);
    }
    const pointers: Pointer[] = [];
    const from = new Map<string, number[]>();
    const add = (owner: string, pointer: Pointer) => {
      from.set(owner, [...(from.get(owner) ?? []), pointers.length]);
      pointers.push({ ...pointer, reach: 1 });
    };
    const center = (unit: string) => squareCenter(first.get(unit)!);
    for (const [citing, cited] of between) {
      const ends = { from: center(citing), to: center(cited) };
      add(ownerOf(citing), { ...ends, color: CITES, bow: 1 });
      add(ownerOf(cited), {
        from: ends.to,
        to: ends.from,
        color: CITED_BY,
        bow: -1,
        fadesAtStart: lines.get(ownerOf(cited))! > BUSY_LINES,
        arrowAtStart: true,
      });
    }
    const left = new Map<string, number>();
    for (const item of items) {
      const owner = ownerOf(item.id);
      left.set(owner, Math.min(left.get(owner) ?? Infinity, item.x));
    }
    const arcs = new Set<string>();
    for (const [citing, cited] of known) {
      const owner = ownerOf(citing);
      if (owner !== ownerOf(cited)) continue;
      const [to, at] = [first.get(citing)!.y, first.get(cited)!.y];
      if (to === at || arcs.has(`${owner} ${at} ${to}`)) continue;
      arcs.add(`${owner} ${at} ${to}`);
      const x = left.get(owner)! - ROW_ARC_INSET;
      add(owner, {
        from: { x, y: center(cited).y },
        to: { x, y: center(citing).y },
        color: FOCUS,
        bow: at < to ? -ROW_ARC_BOW : ROW_ARC_BOW,
        arrowAtStart: true,
      });
    }
    return { pointers, from };
  }),
);

/** The squares outside `target` that cite it, in the Act's order. */
function citingUnits(target: string, refs: readonly ActRef[]): string[] {
  const from = refs.filter(([f, t]) => ownerOf(t) === target && ownerOf(f) !== target);
  return [...new Set(from.map(([f]) => f))].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true }),
  );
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
