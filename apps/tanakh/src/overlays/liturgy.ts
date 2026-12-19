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
import { LITURGY, LITURGY_SHADES } from '@torahmap/overlay-catalog';
import { rowFor } from '@torahmap/kit/controls/keys.ts';
import { optional } from '@torahmap/kit/data/files.ts';
import { parseVerseId, passageRef } from '@torahmap/link/tanakh';
import { LITURGY_FILE, type LiturgyFile } from './liturgy/data.ts';
import { SEFARIA_LINKS_CREDIT } from './references.ts';
import { needsDrawing } from './drawnFor.ts';
import { getVerseText, TEXTS_FILE, type VerseTexts } from '../verseTexts.ts';
// The list of lines takes Echoes' list of parallel verses as it is.
import './echoes.css';

type Shade = (typeof LITURGY_SHADES)[number];

export interface LiturgySettings {
  shade: Shade;
}

export interface LiturgyData {
  liturgy: LiturgyFile;
  texts: VerseTexts | null;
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
// How far pointers reach at rest, in map units. Whole lines at rest cross the map in a tangle.
const STUB_LENGTH = 8;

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
function runsOf(verses: string[]): string[][] {
  const runs: string[][] = [];
  for (const id of verses) {
    const run = runs.at(-1);
    const [last, item] = [run && parseVerseId(run.at(-1)!), parseVerseId(id)];
    const follows = last && item && last.book === item.book && last.chapter === item.chapter;
    if (run && follows && item.verse === last.verse + 1) run.push(id);
    else runs.push([id]);
  }
  return runs;
}

/** Each line's runs. */
const runsByLine = memoByValue((file: LiturgyFile) =>
  file.lines.map(({ verses }) => runsOf(verses)),
);

/**
 * The pointers: one at rest from the last run of each line to the first run of the next, and,
 * shown only when grown, one into and one out of each other run, so a focused verse's pointers
 * start or end at the first verse of its run.
 */
const pointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((file: LiturgyFile, shade: Shade) => {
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
    const runs = runsByLine(file);
    runs.forEach((line, i) => {
      const [before, after] = [runs[i - 1], runs[i + 1]];
      if (after) add(line.at(-1)!, after[0], lineColor(file, shade, i + 1), STUB_LENGTH);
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
  data: { liturgy: LITURGY_FILE, texts: optional(TEXTS_FILE) },
  credits: [SEFARIA_LINKS_CREDIT],

  settingsFromUrl(params: UrlParamValues<typeof LITURGY.urlParams>): LiturgySettings {
    return { shade: params.shade as Shade };
  },

  settingsToUrl(settings: LiturgySettings) {
    return { shade: settings.shade };
  },

  renderControls(container, settings, onChange) {
    const menus = [
      { key: 'shade', label: 'Shade within a part', options: LITURGY_SHADES },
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

  renderFocus(container, hovered, pinned, settings, data, travelTo) {
    const verse = [pinned, hovered].find((v) => v && heardOf(data.liturgy).heard.has(v.id));
    if (!verse) {
      container.replaceChildren();
      return;
    }
    if (needsDrawing(container, [verse.id, settings.shade, data, travelTo]))
      container.replaceChildren(lineList(verse, settings.shade, data, travelTo));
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

/** A run as readers write it: "Psalms 145:1-21". */
function runRef(run: string[]): string {
  const [first, last] = [parseVerseId(run[0])!, parseVerseId(run.at(-1)!)!];
  return passageRef(first.book, first, last);
}

/**
 * For each line that quotes the verse, the line before it, the line itself and the line after,
 * each by the run its pointer starts or ends at. A click on a row travels to that run.
 */
function lineList(
  verse: TanakhLayout,
  shade: Shade,
  data: LiturgyData,
  travelTo: (id: string) => void,
): HTMLElement {
  const file = data.liturgy;
  const runs = runsByLine(file);
  const lines = new Set(heardOf(file).heard.get(verse.id)!.lines);
  const note = document.createElement('div');
  note.className = 'parallel-verses';
  const row = (label: string, line: number, run: string[], here = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.verse = run[0];
    button.classList.toggle('parallel-source', here);
    const ref = document.createElement('span');
    ref.className = 'parallel-ref';
    const swatch = colorToCss(lineColor(file, shade, line));
    ref.innerHTML = `<span style="display:inline-block;width:9px;height:9px;margin-inline-end:6px;border-radius:2px;background:${swatch}"></span>`;
    ref.append(`${label}${runRef(run)}`);
    const quote = document.createElement('span');
    quote.className = 'parallel-quote';
    quote.dir = 'auto';
    const first = parseVerseId(run[0])!;
    quote.textContent =
      (data.texts && getVerseText(data.texts, first.book, first.chapter, first.verse))?.he ?? '';
    button.append(ref, quote);
    button.addEventListener('click', () => travelTo(run[0]));
    return button;
  };
  for (const line of lines) {
    const heading = document.createElement('p');
    heading.textContent = `${file.lines[line].section} · ${file.parts[file.lines[line].part]}`;
    const list = document.createElement('div');
    list.className = 'parallel-list';
    const own = runs[line].find((run) => run.includes(verse.id))!;
    const [before, after] = [runs[line - 1], runs[line + 1]];
    const said = (n: number) =>
      file.lines[n].section === file.lines[line].section ? '' : `${file.lines[n].section}: `;
    if (before) list.append(row(`Before · ${said(line - 1)}`, line - 1, before.at(-1)!));
    list.append(row('', line, own, true));
    if (after) list.append(row(`After · ${said(line + 1)}`, line + 1, after[0]));
    list.addEventListener('keydown', (e) => {
      const next = rowFor(e.key, e.target as Element);
      if (!(next instanceof HTMLElement)) return;
      e.preventDefault();
      next.focus();
    });
    note.append(heading, list);
  }
  return note;
}
