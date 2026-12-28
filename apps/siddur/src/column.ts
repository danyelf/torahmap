// The words of the service, rolling past in a column over the map. siddur.css says on which screens.

import { screenToWorld, worldToScreen, type Camera, type Viewport } from '@torahmap/engine';
import type { ServiceFile, Stop } from '@torahmap/liturgy/animated/service.ts';
import { colorToCss } from '@torahmap/utils';
import { lineColor } from './colors.ts';
import { opensSection, skippedLines, type Passage } from './passage.ts';

/** The empty space on the map that the column is brightest in, in CSS pixels of the window while
 *  the whole map is fitted to it. */
export interface Space {
  middle: number;
  top: number;
  bottom: number;
}

const make = (className: string, ...children: (Node | string)[]): HTMLElement => {
  const element = document.createElement('div');
  element.className = className;
  element.append(...children);
  return element;
};

export function createColumn(
  container: HTMLElement,
  file: ServiceFile,
  stops: Stop[],
  { words, rows, halts }: Passage,
): {
  /** Whether this screen shows it. */
  readonly shown: boolean;
  /** Sizes it to `space`, where `whole` shows the whole map. */
  place(space: Space, whole: Camera): void;
  /** Rolls it to `at`, a halt or between two, and moves it with the map to `camera`. */
  show(at: number, camera: Camera, view: Viewport): void;
} {
  const run = (className: string, from: number, end: number) => {
    const element = document.createElement('span');
    element.className = className;
    for (const { word, quotes } of words.slice(from, end)) {
      const span = document.createElement('span');
      span.textContent = word;
      if (quotes !== null) span.style.setProperty('--quoted', colorToCss(lineColor(file, quotes)));
      element.append(span, ' ');
    }
    return element;
  };

  const roll = make('column-roll');
  roll.lang = 'he';
  const lines = rows.map(({ after, from, quote, quoteEnd, end }) => {
    for (const line of skippedLines(words, after, from)) {
      if (opensSection(words, line.from)) roll.append(make('column-gap'));
      roll.append(
        make('column-skipped', run('', line.from, line.end), ...(line.more ? ['…'] : [])),
      );
    }
    if (opensSection(words, from)) roll.append(make('column-gap'));
    const line = make(
      'column-row',
      run('column-around', from, quote),
      run('column-quote', quote, quoteEnd),
      run('column-around', quoteEnd, end),
    );
    roll.append(line);
    return line;
  });
  const part = make('column-part');
  const inSpace = make('column-space', make('column-pane', roll), part);
  const column = make('column', inSpace);
  container.append(column);

  /** How far down the roll the middle of each halt's row is. */
  let depths: number[] = [];
  let middle = 0;
  let placedBy: Camera;
  let drawnScale = 1;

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

      const { line } = stops[halts[Math.round(at)].stop];
      part.textContent = file.parts[file.lines[line].part];
      part.style.color = colorToCss(lineColor(file, line));
    },
  };
}
