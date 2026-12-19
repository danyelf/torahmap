// Liturgy: the verses the Shabbat morning service quotes, colored by the part of the service where
// each is first heard, with a pointer from each quoting line to the next.

import {
  type Color,
  brighten,
  colorToCss,
  escapeHtml,
  memoByValue,
  memoByValueAndKey,
} from '@torahmap/utils';
import { type GrownPointer, type Pointer, squareCenter } from '@torahmap/engine';
import type { Overlay, UrlParamValues } from '@torahmap/kit/contracts/overlay.ts';
import { placeList } from '@torahmap/kit/panel/placeList.ts';
import { needsDrawing } from '@torahmap/kit/panel/needsDrawing.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { legendCaption } from './legend.ts';
import { getDefaultColor } from '../baseColor.ts';
import { LITURGY, LITURGY_HEARD_UP_TO } from '@torahmap/overlay-catalog';
import { LITURGY_FILE, type LiturgyFile, runRef, runsOf } from './liturgy/data.ts';
import { lineColor, partColor } from './liturgy/colors.ts';
import { SEFARIA_LINKS_CREDIT } from './references.ts';
import collected from '../collected.json';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import './liturgy.css';

type HeardUpTo = (typeof LITURGY_HEARD_UP_TO)[number];

export interface LiturgySettings {
  upto: HeardUpTo;
  /** The line a story stop is at, by its place in the file. */
  line?: number;
}

export interface LiturgyData {
  liturgy: LiturgyFile;
}

// A verse the service does not quote keeps the map's gray pattern at this share of its brightness.
const PLAIN_BRIGHTNESS = 0.45;
// How far pointers reach at rest, in map units. Whole lines at rest cross the map in a tangle.
const STUB_LENGTH = 8;
// At a story stop, the hop that arrived at the line before stays at this opacity, and the hops of
// the verse's other lines are drawn at this one.
const LINGER_OPACITY = 0.45;
const OTHER_OPACITY = 0.2;

interface Heard {
  /** The first line that quotes the verse, by its place in the file. */
  first: number;
  /** Every line that quotes it. */
  lines: number[];
}

/** Each quoted verse's lines. */
const heardOf = memoByValue((file: LiturgyFile) => {
  const heard = new Map<string, Heard>();
  file.lines.forEach(({ verses }, i) => {
    for (const id of verses) {
      const entry = heard.get(id) ?? { first: i, lines: [] };
      entry.lines.push(i);
      heard.set(id, entry);
    }
  });
  return heard;
});

/** How many of the file's lines are said through the part `upto` names. */
function linesHeard(file: LiturgyFile, upto: HeardUpTo): number {
  const last = upto === 'all' ? Infinity : LITURGY_HEARD_UP_TO.indexOf(upto);
  const after = file.lines.findIndex(({ part }) => part > last);
  return after === -1 ? file.lines.length : after;
}

/** The lines heard through `upto` that quote `id`. */
function linesQuoting(file: LiturgyFile, upto: HeardUpTo, id: string): number[] {
  const heard = linesHeard(file, upto);
  return (heardOf(file).get(id)?.lines ?? []).filter((line) => line < heard);
}

/** Each line's runs. */
const runsByLine = memoByValue((file: LiturgyFile) =>
  file.lines.map(({ verses }) => runsOf(verses)),
);

/**
 * The pointers among the first `heard` lines: at rest, a stub from the last run of each line
 * toward the first run of the next; grown, a hop from each line to each run of the next, and from
 * each run to the next line, which bows to the left and ends in an arrowhead. `hop` finds one by
 * the line it leaves and the first verses of the runs it joins, `leaves` gives the line each
 * leaves by its index, and `from` lists each verse's.
 */
const pointerList = memoByValue((items: TanakhLayout[]) =>
  memoByValueAndKey((file: LiturgyFile, heard: number) => {
    const byId = new Map(items.map((item) => [item.id, item]));
    const pointers: Pointer[] = [];
    const hop = new Map<string, number>();
    const leaves: number[] = [];
    const from = new Map<string, number[]>();
    const runs = runsByLine(file).slice(0, heard);
    const add = (start: string[], end: string[], pointer: Omit<Pointer, 'from' | 'to'>) => {
      const [a, b] = [byId.get(start[0]), byId.get(end[0])];
      if (!a || !b || a === b) return undefined;
      pointers.push({ from: squareCenter(a), to: squareCenter(b), ...pointer });
      return pointers.length - 1;
    };
    const addHop = (line: number, start: string[], end: string[]) => {
      const key = hopKey(line, start, end);
      if (hop.has(key)) return;
      const color = lineColor(file, line + 1);
      const index = add(start, end, { color, reach: 1, bow: 1, arrowAtEnd: true });
      if (index === undefined) return;
      hop.set(key, index);
      leaves[index] = line;
      for (const id of [...start, ...end]) from.set(id, [...(from.get(id) ?? []), index]);
    };
    runs.forEach((line, i) => {
      const after = runs[i + 1];
      if (!after) return;
      add(line.at(-1)!, after[0], { color: lineColor(file, i + 1), length: STUB_LENGTH });
      for (const run of after) addHop(i, line.at(-1)!, run);
      for (const run of line) addHop(i, run, after[0]);
    });
    return { pointers, hop, leaves, from };
  }),
);

const hopKey = (line: number, start: string[], end: string[]) => `${line} ${start[0]} ${end[0]}`;

/**
 * At a story stop on `line`, which quotes `verse`: the hop that arrived at it, the one that arrived
 * at the line before, lingering, and the hops of the verse's other lines, dimmed. The hop on to
 * the next line waits for the next stop.
 */
function storyHops(
  file: LiturgyFile,
  heard: number,
  { hop, leaves, from }: ReturnType<ReturnType<typeof pointerList>>,
  line: number,
  verse: string,
): GrownPointer[] {
  const runs = runsByLine(file);
  const into = (n: number, run: string[]) =>
    n > 0 && n < heard ? hop.get(hopKey(n - 1, runs[n - 1].at(-1)!, run)) : undefined;
  const arrived = into(
    line,
    runs[line].find((run) => run.includes(verse))!,
  );
  const before = into(line - 1, runs[line - 1]?.[0] ?? []);
  const others = (from.get(verse) ?? []).filter(
    (i) => leaves[i] !== line - 1 && leaves[i] !== line,
  );
  return [
    ...others.map((index) => ({ index, opacity: OTHER_OPACITY })),
    ...(before === undefined ? [] : [{ index: before, opacity: LINGER_OPACITY }]),
    ...(arrived === undefined ? [] : [{ index: arrived, opacity: 1 }]),
  ];
}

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
    const line = Number(params.line);
    return { upto: params.upto as HeardUpTo, ...(Number.isInteger(line) && { line }) };
  },

  settingsToUrl(settings: LiturgySettings) {
    return {
      upto: settings.upto,
      ...(settings.line !== undefined && { line: String(settings.line) }),
    };
  },

  // A verse the reader pins is not at a story's line.
  settingsOnPin: (_verse, { upto }) => ({ upto }),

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
    const heard = heardOf(data.liturgy);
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
    const heard = linesHeard(data.liturgy, settings.upto);
    const list = pointerList(items)(data.liturgy, heard);
    const { line } = settings;
    if (line !== undefined && data.liturgy.lines[line]?.verses.includes(verse.id) && line < heard)
      return storyHops(data.liturgy, heard, list, line, verse.id);
    return (list.from.get(verse.id) ?? []).map(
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
