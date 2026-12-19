// Liturgy: the verses the Shabbat morning service quotes, colored by the part of the service where
// each is first heard, with a pointer from each quoting line to the next.

import {
  type Color,
  brighten,
  colorToCss,
  escapeHtml,
  maxChroma,
  memoByValue,
  memoByValueAndKey,
  oklchToRgb,
} from '@torahmap/utils';
import { type GrownPointer, type Pointer, squareCenter } from '@torahmap/engine';
import type { Overlay, UrlParamValues } from '@torahmap/kit/contracts/overlay.ts';
import { needsDrawing, placeList } from '@torahmap/kit/panel/placeList.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { legendCaption } from './legend.ts';
import { getDefaultColor } from '../baseColor.ts';
import { LITURGY, LITURGY_HEARD_UP_TO } from '@torahmap/overlay-catalog';
import { parseVerseId, passageRef } from '@torahmap/link/tanakh';
import { LITURGY_FILE, type LiturgyFile } from './liturgy/data.ts';
import { SEFARIA_LINKS_CREDIT } from './references.ts';
import collected from '../collected.json';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import './liturgy.css';

type HeardUpTo = (typeof LITURGY_HEARD_UP_TO)[number];

export interface LiturgySettings {
  upto: HeardUpTo;
}

export interface LiturgyData {
  liturgy: LiturgyFile;
}

// OKLCH hues of the six parts, once round the wheel in the order of the service: gold, green, cyan,
// blue, magenta, coral.
const PART_HUES = [85, 145, 205, 262, 320, 25];
// Within a part, from its first line to its last, the hue moves this many degrees and the
// lightness between these two.
const HUE_SPAN = 26;
const LIGHTNESS = [0.64, 0.84];
const CHROMA_CAP = 0.17;

/** The color of part `part` at `t`, 0 for its first line and 1 for its last. */
function partColor(part: number, t: number): Color {
  const hue = PART_HUES[part] + HUE_SPAN * (t - 0.5);
  const lightness = LIGHTNESS[0] + (LIGHTNESS[1] - LIGHTNESS[0]) * t;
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

const lineColor = (file: LiturgyFile, line: number): Color =>
  partColor(file.lines[line].part, heardOf(file).placeInPart[line]);

/** How many of the file's lines are said through the part `upto` names. */
function linesHeard(file: LiturgyFile, upto: HeardUpTo): number {
  const last = upto === 'all' ? Infinity : LITURGY_HEARD_UP_TO.indexOf(upto);
  const after = file.lines.findIndex(({ part }) => part > last);
  return after === -1 ? file.lines.length : after;
}

/** The lines heard through `upto` that quote `id`. */
function linesQuoting(file: LiturgyFile, upto: HeardUpTo, id: string): number[] {
  const heard = linesHeard(file, upto);
  return (heardOf(file).heard.get(id)?.lines ?? []).filter((line) => line < heard);
}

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
 * The pointers among the first `heard` lines: at rest, a stub from the last run of each line
 * toward the first run of the next; grown, from each run, one in from the line before, arrowhead
 * at the run, and one on to the line after. A pair bows to the left going from the earlier line to
 * the later, so it draws one curve whichever end is focused.
 */
const pointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((file: LiturgyFile, heard: number) => {
    const byId = new Map(items.map((item) => [item.id, item]));
    const pointers: Pointer[] = [];
    const from = new Map<string, number[]>();
    const add = (start: string[], end: string[], pointer: Omit<Pointer, 'from' | 'to'>) => {
      const [a, b] = [byId.get(start[0]), byId.get(end[0])];
      if (!a || !b || a === b) return;
      pointers.push({ from: squareCenter(a), to: squareCenter(b), ...pointer });
      if (pointer.length) return;
      for (const id of start) from.set(id, [...(from.get(id) ?? []), pointers.length - 1]);
    };
    const runs = runsByLine(file).slice(0, heard);
    runs.forEach((line, i) => {
      const [before, after] = [runs[i - 1], runs[i + 1]];
      if (after)
        add(line.at(-1)!, after[0], { color: lineColor(file, i + 1), length: STUB_LENGTH });
      for (const run of line) {
        if (before) {
          const color = lineColor(file, i);
          add(run, before.at(-1)!, { color, reach: 1, bow: -1, arrowAtStart: true });
        }
        if (after) add(run, after[0], { color: lineColor(file, i + 1), reach: 1, bow: 1 });
      }
    });
    return { pointers, from };
  }),
);

function gradientCss(part: number): string {
  const stops = [0, 0.5, 1].map((t) => colorToCss(partColor(part, t)));
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

const swatch = (color: Color) =>
  `<span class="liturgy-swatch" style="background:${colorToCss(color)}"></span>`;

const SIDDUR_CREDIT = {
  source: 'Daat Siddur Ashkenaz, from Sefaria',
  url: 'https://www.sefaria.org/Siddur_Ashkenaz',
  collected: collectedMonth(collected.siddur),
};

export const liturgyOverlay: Overlay<TanakhIdentity, LiturgySettings, LiturgyData> = {
  ...LITURGY,
  data: { liturgy: LITURGY_FILE },
  credits: [SEFARIA_LINKS_CREDIT, SIDDUR_CREDIT],

  settingsFromUrl(params: UrlParamValues<typeof LITURGY.urlParams>): LiturgySettings {
    return { upto: params.upto as HeardUpTo };
  },

  settingsToUrl(settings: LiturgySettings) {
    return { upto: settings.upto };
  },

  renderControls(container, settings, onChange, data) {
    if (!data) return;
    if (!container.querySelector('select')) {
      const options: [HeardUpTo, string][] = [
        ...data.liturgy.parts.map((name, i): [HeardUpTo, string] => [LITURGY_HEARD_UP_TO[i], name]),
        ['all', 'The whole service'],
      ];
      container.innerHTML =
        `<div class="liturgy-controls"><label for="liturgy-upto">Heard up to</label><select id="liturgy-upto" class="${CONTROL.select}">` +
        options
          .map(([upto, name]) => `<option value="${upto}">${escapeHtml(name)}</option>`)
          .join('') +
        `</select></div>`;
      const select = container.querySelector('select')!;
      select.addEventListener('change', () =>
        onChange((current) => ({ ...current, upto: select.value as HeardUpTo })),
      );
    }
    container.querySelector('select')!.value = settings.upto;
  },

  pictureFor({ items, settings, data }) {
    const { heard } = heardOf(data.liturgy);
    const said = linesHeard(data.liturgy, settings.upto);
    return {
      colors: items.map(({ id }, i) => {
        const first = heard.get(id)?.first;
        return first !== undefined && first < said
          ? lineColor(data.liturgy, first)
          : brighten(getDefaultColor(i), PLAIN_BRIGHTNESS);
      }),
    };
  },

  pointersFor({ items, settings, data }) {
    return pointerList(items)(data.liturgy, linesHeard(data.liturgy, settings.upto)).pointers;
  },

  grownPointersFor({ items, settings, data, focus }) {
    const verse = focus.pinned ?? focus.hovered;
    if (!verse) return [];
    const { from } = pointerList(items)(data.liturgy, linesHeard(data.liturgy, settings.upto));
    return (from.get(verse.id) ?? []).map(
      (index) => ({ index, opacity: 1 }) satisfies GrownPointer,
    );
  },

  renderFocus(container, hovered, pinned, settings, data, travelTo) {
    const verse = [pinned, hovered].find(
      (v) => v && linesQuoting(data.liturgy, settings.upto, v.id).length > 0,
    );
    if (!verse) {
      container.replaceChildren();
      return;
    }
    if (needsDrawing(container, [verse.id, settings.upto, data, travelTo]))
      container.replaceChildren(...lineLists(verse, settings.upto, data.liturgy, travelTo));
  },

  renderLegend(container, _settings, data) {
    if (!data) {
      container.innerHTML = '';
      return;
    }
    container.innerHTML =
      data.liturgy.parts
        .map(
          (name, part) =>
            `<div style="display:flex;align-items:center;gap:8px;margin:3px 0">` +
            `<span style="width:56px;height:12px;border-radius:2px;background:${gradientCss(part)}"></span>` +
            `<span>${name}</span></div>`,
        )
        .join('') + legendCaption('Gray: not in the service');
  },

  renderSidebarInfo(verse, _isPinned, settings, data) {
    const lines = linesQuoting(data.liturgy, settings.upto, verse.id);
    if (lines.length === 0) return null;
    const info = document.createElement('div');
    for (const line of lines) {
      const { section, opening } = data.liturgy.lines[line];
      const said = document.createElement('div');
      said.innerHTML = swatch(lineColor(data.liturgy, line));
      said.append(section);
      if (opening) {
        const words = document.createElement('span');
        words.dir = 'rtl';
        words.lang = 'he';
        words.textContent = opening;
        said.append(' ', words);
      }
      info.append(said);
    }
    return info;
  },
};

/** A run as readers write it: "Psalms 145:1-21". */
function runRef(run: string[]): string {
  const [first, last] = [parseVerseId(run[0])!, parseVerseId(run.at(-1)!)!];
  return passageRef(first.book, first, last);
}

/**
 * For each line heard through `upto` that quotes the verse, a list of the line before it, the line
 * itself and the line after, each by the run its pointer starts or ends at and the line's opening
 * words. A click on a row travels to that run.
 */
function lineLists(
  verse: TanakhLayout,
  upto: HeardUpTo,
  file: LiturgyFile,
  travelTo: (id: string) => void,
): HTMLElement[] {
  const runs = runsByLine(file).slice(0, linesHeard(file, upto));
  return linesQuoting(file, upto, verse.id).map((line) => {
    const said = (n: number) =>
      file.lines[n].section === file.lines[line].section ? '' : `${file.lines[n].section}: `;
    const row = (n: number, run: string[], label: string) => ({
      line: n,
      place: { id: run[0], ref: `${label}${runRef(run)}`, quote: file.lines[n].opening },
    });
    const own = runs[line].find((run) => run.includes(verse.id))!;
    const rows = [
      runs[line - 1] && row(line - 1, runs[line - 1].at(-1)!, `Before · ${said(line - 1)}`),
      row(line, own, ''),
      runs[line + 1] && row(line + 1, runs[line + 1][0], `After · ${said(line + 1)}`),
    ].filter((r) => r !== undefined);
    const list = placeList(
      `${file.lines[line].section} · ${file.parts[file.lines[line].part]}`,
      rows.map((r) => r.place),
      travelTo,
    );
    list.querySelectorAll('button').forEach((button, i) => {
      button.classList.toggle('place-here', rows[i].line === line);
      button
        .querySelector('.place-ref')!
        .insertAdjacentHTML('afterbegin', swatch(lineColor(file, rows[i].line)));
    });
    return list;
  });
}
