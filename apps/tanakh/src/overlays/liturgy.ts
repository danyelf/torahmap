// Liturgy: the verses the Shabbat morning service quotes, colored by the part of the service where
// each is first heard, with a pointer from each quoting line to the next.

import {
  type Color,
  brighten,
  colorToCss,
  maxChroma,
  memoByValue,
  memoByValueAndKey,
  oklchToRgb,
} from '@torahmap/utils';
import { type GrownPointer, type Pointer, squareCenter } from '@torahmap/engine';
import type { Overlay, UrlParamValues } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { legendCaption } from './legend.ts';
import { getDefaultColor } from '../baseColor.ts';
import { LITURGY, LITURGY_RESTS, LITURGY_SHADES } from '@torahmap/overlay-catalog';
import { LITURGY_FILE, type LiturgyFile } from './liturgy/data.ts';
import { SEFARIA_LINKS_CREDIT } from './references.ts';

type Shade = (typeof LITURGY_SHADES)[number];
type Rest = (typeof LITURGY_RESTS)[number];

export interface LiturgySettings {
  shade: Shade;
  rest: Rest;
}

export interface LiturgyData {
  liturgy: LiturgyFile;
}

// OKLCH hues of the six parts, once round the wheel in the order of the service: gold, green, cyan,
// blue, magenta, coral.
const PART_HUES = [85, 145, 205, 262, 320, 25];

// How each part's color moves from its first line to its last: hues this many degrees apart, and
// lightness between these two.
const SHADES: Record<Shade, { hueSpan: number; light: [number, number] }> = {
  hue: { hueSpan: 40, light: [0.74, 0.74] },
  light: { hueSpan: 0, light: [0.6, 0.88] },
  both: { hueSpan: 26, light: [0.64, 0.84] },
};
const CHROMA_CAP = 0.17;

/** The color of part `part` at `t`, 0 for its first line and 1 for its last. */
function partColor(shade: Shade, part: number, t: number): Color {
  const { hueSpan, light } = SHADES[shade];
  const hue = PART_HUES[part] + hueSpan * (t - 0.5);
  const lightness = light[0] + (light[1] - light[0]) * t;
  return oklchToRgb(lightness, Math.min(0.92 * maxChroma(lightness, hue), CHROMA_CAP), hue);
}

// A verse the service does not quote keeps the map's gray pattern at this share of its brightness.
const PLAIN_BRIGHTNESS = 0.45;
// How far pointers reach at rest, in map units: a stub, or past any distance on the map.
const REST_LENGTH: Record<Rest, number> = { stubs: 8, whole: 1e6 };

interface Heard {
  /** The first line that quotes the verse, by its place in the file. */
  first: number;
  /** Every line that quotes it. */
  lines: number[];
}

/** Each quoted verse's lines, and each line's place within its part, 0 to 1. */
const heardOf = memoByValue((file: LiturgyFile) => {
  const heard = new Map<string, Heard>();
  file.lines.forEach(({ verses }, i) => {
    for (const id of verses) {
      const entry = heard.get(id) ?? { first: i, lines: [] };
      entry.lines.push(i);
      heard.set(id, entry);
    }
  });
  const firstOfPart = new Map<number, number>();
  const lastOfPart = new Map<number, number>();
  file.lines.forEach(({ part }, i) => {
    if (!firstOfPart.has(part)) firstOfPart.set(part, i);
    lastOfPart.set(part, i);
  });
  const placeInPart = file.lines.map(({ part }, i) => {
    const [first, last] = [firstOfPart.get(part)!, lastOfPart.get(part)!];
    return last === first ? 0.5 : (i - first) / (last - first);
  });
  return { heard, placeInPart };
});

const lineColor = (file: LiturgyFile, shade: Shade, line: number): Color =>
  partColor(shade, file.lines[line].part, heardOf(file).placeInPart[line]);

/**
 * A line's verses in runs of consecutive verses of one chapter, so a psalm said whole is one run.
 * Its pointers start and end at its first verse.
 */
function runsOf(verses: string[], byId: Map<string, TanakhLayout>): string[][] {
  const runs: string[][] = [];
  for (const id of verses) {
    const run = runs.at(-1);
    const [last, item] = [run && byId.get(run.at(-1)!), byId.get(id)];
    const follows = last && item && last.book === item.book && last.chapter === item.chapter;
    if (run && follows && item.verse === last.verse + 1) run.push(id);
    else runs.push([id]);
  }
  return runs;
}

/**
 * The pointers: one at rest from the last run of each line to the first run of the next, and,
 * shown only when grown, one into and one out of each other run, so a focused verse's pointers
 * start or end at the first verse of its run.
 */
const pointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((file: LiturgyFile, key: `${Shade} ${Rest}`) => {
    const [shade, rest] = key.split(' ') as [Shade, Rest];
    const byId = new Map(items.map((item) => [item.id, item]));
    const pointers: Pointer[] = [];
    const through = new Map<string, number[]>();
    const add = (from: string[], to: string[], color: Color, length?: number) => {
      const [a, b] = [byId.get(from[0]), byId.get(to[0])];
      if (!a || !b || a === b) return;
      pointers.push({ from: squareCenter(a), to: squareCenter(b), length, color, reach: 1 });
      for (const id of [...from, ...to])
        through.set(id, [...(through.get(id) ?? []), pointers.length - 1]);
    };
    const runs = file.lines.map(({ verses }) => runsOf(verses, byId));
    runs.forEach((line, i) => {
      const [before, after] = [runs[i - 1], runs[i + 1]];
      if (after) add(line.at(-1)!, after[0], lineColor(file, shade, i + 1), REST_LENGTH[rest]);
      for (const [r, run] of line.entries()) {
        if (before && r > 0) add(before.at(-1)!, run, lineColor(file, shade, i));
        if (after && r < line.length - 1) add(run, after[0], lineColor(file, shade, i + 1));
      }
    });
    return { pointers, through };
  }),
);

function gradientCss(shade: Shade, part: number): string {
  const stops = [0, 0.5, 1].map((t) => colorToCss(partColor(shade, part, t)));
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

export const liturgyOverlay: Overlay<TanakhIdentity, LiturgySettings, LiturgyData> = {
  ...LITURGY,
  data: { liturgy: LITURGY_FILE },
  credits: [SEFARIA_LINKS_CREDIT],

  settingsFromUrl(params: UrlParamValues<typeof LITURGY.urlParams>): LiturgySettings {
    return { shade: params.shade as Shade, rest: params.rest as Rest };
  },

  settingsToUrl(settings: LiturgySettings) {
    return { shade: settings.shade, rest: settings.rest };
  },

  renderControls(container, settings, onChange) {
    const menus = [
      { key: 'shade', label: 'Shade within a part', options: LITURGY_SHADES },
      { key: 'rest', label: 'Pointers at rest', options: LITURGY_RESTS },
    ] as const;
    if (!container.querySelector('select')) {
      container.innerHTML = menus
        .map(
          ({ key, label, options }) =>
            `<label style="display:block">${label} <select data-key="${key}" style="min-height: 28px">` +
            options.map((o) => `<option value="${o}">${o}</option>`).join('') +
            `</select></label>`,
        )
        .join('');
      container
        .querySelectorAll('select')
        .forEach((select) =>
          select.addEventListener('change', () =>
            onChange((current) => ({ ...current, [select.dataset.key!]: select.value })),
          ),
        );
    }
    for (const { key } of menus)
      container.querySelector<HTMLSelectElement>(`select[data-key="${key}"]`)!.value =
        settings[key];
  },

  pictureFor({ items, settings, data }) {
    const { heard } = heardOf(data.liturgy);
    return {
      colors: items.map(({ id }, i) => {
        const at = heard.get(id);
        return at
          ? lineColor(data.liturgy, settings.shade, at.first)
          : brighten(getDefaultColor(i), PLAIN_BRIGHTNESS);
      }),
    };
  },

  pointersFor({ items, settings, data }) {
    return pointerList(items)(data.liturgy, `${settings.shade} ${settings.rest}`).pointers;
  },

  grownPointersFor({ items, settings, data, focus }) {
    const verse = focus.pinned ?? focus.hovered;
    if (!verse) return [];
    const { through } = pointerList(items)(data.liturgy, `${settings.shade} ${settings.rest}`);
    return [...new Set(through.get(verse.id))].map(
      (index) => ({ index, opacity: 1 }) satisfies GrownPointer,
    );
  },

  renderLegend(container, settings, data) {
    if (!data) {
      container.innerHTML = '';
      return;
    }
    container.innerHTML =
      data.liturgy.parts
        .map(
          (name, part) =>
            `<div style="display:flex;align-items:center;gap:8px;margin:3px 0">` +
            `<span style="width:56px;height:12px;border-radius:2px;background:${gradientCss(settings.shade, part)}"></span>` +
            `<span>${name}</span></div>`,
        )
        .join('') + legendCaption('Gray: not in the service');
  },

  getHoverInfo(verse, _settings, data) {
    const at = heardOf(data.liturgy).heard.get(verse.id);
    if (!at) return null;
    const names = [...new Set(at.lines.map((line) => data.liturgy.lines[line].section))];
    return names.join(', ');
  },
};
