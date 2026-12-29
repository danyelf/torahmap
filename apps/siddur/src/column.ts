// The words of the service, rolling past in a column over the map. siddur.css says on which screens.

import { screenToWorld, worldToScreen, type Camera, type Viewport } from '@torahmap/engine';
import type { ServiceFile, Stop } from '@torahmap/liturgy/animated/service.ts';
import { colorToCss } from '@torahmap/utils';
import { headColor, lineColor } from './colors.ts';
import { make } from './make.ts';
import { opensSection, type Passage } from './passage.ts';

/** The empty space on the map that the column is brightest in, in CSS pixels of the window while
 *  the whole map is fitted to it. */
export interface Space {
  middle: number;
  top: number;
  bottom: number;
}

export function createColumn(
  container: HTMLElement,
  file: ServiceFile,
  stops: Stop[],
  { words, quoted, rows, halts }: Passage,
  form?: string,
): {
  /** Whether this screen shows it. */
  readonly shown: boolean;
  /** Sizes it to `space`, where `whole` shows the whole map. */
  place(space: Space, whole: Camera): void;
  /** Rolls it to `at`, a halt or between two, and moves it with the map to `camera`. */
  show(at: number, camera: Camera, view: Viewport): void;
} {
  /** The words on the page, by their number: a small row shows only its first few. */
  const shownWords = new Map<number, HTMLElement>();
  const lines = rows.map(({ from, end, small, more, label, skip }) => {
    // MOCKUP #889
    if (label !== undefined) {
      const name = make('div', 'column-row column-psalm', label);
      name.lang = 'en';
      return name;
    }
    if (skip) {
      const color = lineColor(file, words[from].quotes ?? words[from - 1].quotes!);
      const span = make('span', '', '…');
      span.style.setProperty('--quoted', colorToCss(color));
      span.style.setProperty('--said', colorToCss(headColor(color)));
      shownWords.set(from, span);
      const row = make('div', 'column-row column-skip', span);
      if (form === 'c') row.style.marginBlock = `${(skip.verses - 5) * 0.05}em`;
      if (form === 'd') {
        span.textContent = '';
        span.classList.add('column-dots');
        for (let v = 2; v < skip.verses; v++) span.append(make('i', ''));
      }
      return row;
    }
    const spans: (Node | string)[] = [];
    for (let w = from; w < end; w++) {
      const { word, quotes } = words[w];
      const span = make('span', '', word);
      if (quotes !== null) {
        const color = lineColor(file, quotes);
        span.style.setProperty('--quoted', colorToCss(color));
        span.style.setProperty('--said', colorToCss(headColor(color)));
      }
      shownWords.set(w, span);
      spans.push(span, ' ');
    }
    return make('div', small ? 'column-row column-small' : 'column-row', ...spans, more ? '…' : '');
  });
  const roll = make('div', 'column-roll');
  roll.lang = 'he';
  rows.forEach(({ from }, i) => {
    if (opensSection(words, from) && from !== rows[i - 1]?.from)
      roll.append(make('div', 'column-gap'));
    roll.append(lines[i]);
  });
  const part = make('div', 'column-part');
  const inSpace = make('div', 'column-space', make('div', 'column-pane', roll), part);
  const column = make('div', 'column', inSpace);
  container.append(column);

  /** How far down the roll the middle of each halt's row is. */
  let depths: number[] = [];
  let middle = 0;
  let placedBy: Camera;
  let drawnScale = 1;
  let current: number | null = null;

  /** Marks the words that `stop` quotes as the ones being said. */
  function say(stop: number): void {
    if (stop === current) return;
    const mark = (of: number, on: boolean) => {
      for (const w of quoted[of]) shownWords.get(w)?.classList.toggle('said', on);
    };
    if (current !== null) mark(current, false);
    mark(stop, true);
    current = stop;
  }

  return {
    get shown() {
      return getComputedStyle(column).display !== 'none';
    },
    place(space, whole) {
      placedBy = whole;
      middle = (space.top + space.bottom) / 2;
      column.style.setProperty('--top', `${space.top}px`);
      column.style.setProperty('--bottom', `${space.bottom}px`);
      inSpace.style.left = `${space.middle}px`;
      for (const line of lines) line.style.fontSize = '';
      // A row too long for the column is set smaller.
      const room = roll.clientWidth;
      const widths = lines.map((line) => line.scrollWidth);
      lines.forEach((line, i) => {
        if (widths[i] > room) line.style.fontSize = `${room / widths[i]}em`;
      });
      const centers = lines.map((line) => line.offsetTop + line.offsetHeight / 2);
      depths = halts.map(({ row }) => centers[row]);
    },
    show(at, camera, view) {
      const corner = worldToScreen(screenToWorld({ x: 0, y: 0 }, placedBy, view), camera, view);
      const scale = camera.zoom / placedBy.zoom;
      column.style.transform = `translate(${corner.x}px, ${corner.y}px) scale(${scale})`;
      // A layer of its own is cheap to move, but keeps its letters as they were drawn, blurred at
      // another scale.
      roll.style.willChange = scale === drawnScale ? 'transform' : 'auto';
      drawnScale = scale;

      const halt = Math.min(halts.length - 1, Math.floor(at));
      const next = depths[Math.min(halts.length - 1, halt + 1)];
      const depth = depths[halt] + (at - halt) * (next - depths[halt]);
      roll.style.transform = `translateY(${middle - depth}px)`;

      const { stop } = halts[Math.round(at)];
      say(stop);
      const { line } = stops[stop];
      part.textContent = file.parts[file.lines[line].part];
      part.style.color = colorToCss(lineColor(file, line));
    },
  };
}
