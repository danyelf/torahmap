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
import { LITURGY, type LITURGY_SHADES } from '@torahmap/overlay-catalog';
import { LITURGY_FILE, type LiturgyFile } from './liturgy/data.ts';
import { SEFARIA_LINKS_CREDIT } from './references.ts';

type Shade = (typeof LITURGY_SHADES)[number];

export interface LiturgySettings {
  shade: Shade;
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
// Pointers at rest reach this far, in map units.
const POINTER_LENGTH = 8;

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
 * The pointers: one at rest from the last verse of each line to the first of the next, and, shown
 * only when grown, one into and one out of each verse a line quotes, so a focused verse's pointers
 * start or end at it.
 */
const pointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((file: LiturgyFile, shade: Shade) => {
    const centers = new Map(items.map((item) => [item.id, squareCenter(item)]));
    const pointers: Pointer[] = [];
    const through = new Map<string, number[]>();
    const add = (fromId: string, toId: string, color: Color, length?: number) => {
      const [from, to] = [centers.get(fromId), centers.get(toId)];
      if (!from || !to || (from.x === to.x && from.y === to.y)) return;
      pointers.push({ from, to, length, color, reach: 1 });
      for (const id of [fromId, toId])
        through.set(id, [...(through.get(id) ?? []), pointers.length - 1]);
    };
    const { lines } = file;
    lines.forEach(({ verses }, i) => {
      const [before, after] = [lines[i - 1], lines[i + 1]];
      if (after)
        add(verses.at(-1)!, after.verses[0], lineColor(file, shade, i + 1), POINTER_LENGTH);
      for (const [v, id] of verses.entries()) {
        if (before && v > 0) add(before.verses.at(-1)!, id, lineColor(file, shade, i));
        if (after && v < verses.length - 1) add(id, after.verses[0], lineColor(file, shade, i + 1));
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
    return { shade: params.shade as Shade };
  },

  settingsToUrl(settings: LiturgySettings) {
    return { shade: settings.shade };
  },

  renderControls(container, settings, onChange) {
    if (!container.querySelector('select')) {
      container.innerHTML = `<label>Shade within a part <select style="min-height: 28px">${(
        Object.keys(SHADES) as Shade[]
      )
        .map((s) => `<option value="${s}">${s}</option>`)
        .join('')}</select></label>`;
      container.querySelector('select')!.addEventListener('change', (e) => {
        const shade = (e.target as HTMLSelectElement).value as Shade;
        onChange((current) => ({ ...current, shade }));
      });
    }
    container.querySelector('select')!.value = settings.shade;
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
    return pointerList(items)(data.liturgy, settings.shade).pointers;
  },

  grownPointersFor({ items, settings, data, focus }) {
    const verse = focus.pinned ?? focus.hovered;
    if (!verse) return [];
    const { through } = pointerList(items)(data.liturgy, settings.shade);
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
