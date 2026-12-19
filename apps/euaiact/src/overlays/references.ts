// What one article cites, and what cites it: the article under the pointer, or else the one typed.

import { type Pointer, squareCenter } from '@torahmap/engine';
import type { UrlParamSpec } from '@torahmap/link';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
import { hex, memoByValue, type Color } from '@torahmap/utils';
import { REFS_FILE, type ActRef } from '../data.ts';
import { layerOf, ownerOf } from '../ids.ts';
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
}

export const REFERENCE_PARAMS = [
  { key: 'article', kind: 'text', default: '6' },
] as const satisfies readonly UrlParamSpec[];

/** Whether `unit` is `target` or inside it: "5(1)(h)" is inside "5(1)" and "5". */
const inside = (unit: string, target: string): boolean =>
  unit === target || unit.startsWith(`${target}(`);

/** The article or annex whose references a hover on `item` shows; null for a recital or nothing. */
const hoverTarget = (item: ActItem | null): string | null =>
  item && layerOf(item.id) !== 'recital' ? ownerOf(item.id) : null;

export const referencesOverlay: Overlay<ActItem, ReferenceSettings, ReferenceData> = {
  id: 'references',
  name: 'What points here',
  description:
    'Point at an article, or type one: it shows white, what it cites in green, and what cites it in magenta.',
  data: { refs: REFS_FILE },
  urlParams: REFERENCE_PARAMS,
  settingsFromUrl: (params) => ({ article: params.article ?? '6' }),
  settingsToUrl: ({ article }): Record<string, string> => (article === '6' ? {} : { article }),

  pictureFor: ({ items, settings, data, focus }) => ({
    colors: colorsOf(items, settings, focus.hovered, data),
  }),
  hoverChangesPicture: (before, after) => hoverTarget(before) !== hoverTarget(after),

  pointersFor: ({ items, data }) => referencePointers(items)(data).pointers,
  grownPointersFor: ({ items, settings, data, focus }) => {
    const target = hoverTarget(focus.hovered) ?? settings.article;
    return (referencePointers(items)(data).from.get(target) ?? []).map((index) => ({
      index,
      opacity: 1,
    }));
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

// An article with more lines than this is busy: its lines fade out toward it, where they pile up.
const BUSY_LINES = 10;

/**
 * A line each way along every reference from one article or annex to another, shown only while
 * grown, and which of them start at each article. Each reaches the far end in that end's legend
 * color, and bows left going from the citing square to the cited one, so a reference draws one
 * curve from either end.
 */
const referencePointers = memoByValue((items: ActItem[]) =>
  memoByValue(({ refs }: ReferenceData) => {
    const first = firstSquares(items);
    const between = refs.filter(([f, t]) => ownerOf(f) !== ownerOf(t));
    const lines = new Map<string, number>();
    for (const ends of between) {
      for (const unit of ends) lines.set(ownerOf(unit), (lines.get(ownerOf(unit)) ?? 0) + 1);
    }
    const pointers: Pointer[] = [];
    const from = new Map<string, number[]>();
    const add = (start: string, end: string, pointer: Omit<Pointer, 'from' | 'to'>) => {
      const owner = ownerOf(start);
      from.set(owner, [...(from.get(owner) ?? []), pointers.length]);
      const fadesAtStart = lines.get(owner)! > BUSY_LINES;
      const ends = { from: squareCenter(first.get(start)!), to: squareCenter(first.get(end)!) };
      pointers.push({ ...pointer, ...ends, reach: 1, fadesAtStart });
    };
    for (const [citing, cited] of between) {
      if (!first.has(citing) || !first.has(cited)) continue;
      add(citing, cited, { color: CITES, bow: 1 });
      add(cited, citing, { color: CITED_BY, bow: -1 });
    }
    return { pointers, from };
  }),
);

function colorsOf(
  items: ActItem[],
  { article }: ReferenceSettings,
  hovered: ActItem | null,
  { refs }: ReferenceData,
): Color[] {
  const focus = hoverTarget(hovered) ?? article;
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
