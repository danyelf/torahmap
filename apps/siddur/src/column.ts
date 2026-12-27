// The words of the service, rolling past in a column over the map. siddur.css says on which screens.

import type { ServiceFile, Stop } from '@torahmap/liturgy/animated/service.ts';
import { colorToCss } from '@torahmap/utils';
import { lineColor } from './colors.ts';
import { opensSection, skippedLines, type Passage } from './passage.ts';

/** The empty space on the map that the column is brightest in, in CSS pixels of the window. */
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
  { words, rows, rowOf }: Passage,
): {
  /** Whether this screen shows it. */
  readonly shown: boolean;
  /** Sizes it to `space`. */
  place(space: Space): void;
  /** Rolls it to `at`, a stop or between two, with the words of the stop `lit` lit. */
  show(at: number, lit: number | null): void;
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
  const column = make('column', make('column-pane', roll), part);
  container.append(column);

  /** How far down the roll the middle of each stop's row is. */
  let depths: number[] = [];
  let middle = 0;
  let litRow: HTMLElement | null = null;

  return {
    get shown() {
      return getComputedStyle(column).display !== 'none';
    },
    place(space) {
      middle = (space.top + space.bottom) / 2;
      column.style.setProperty('--top', `${space.top}px`);
      column.style.setProperty('--bottom', `${space.bottom}px`);
      column.style.left = `${space.middle}px`;
      for (const line of lines) line.style.fontSize = '';
      // A row too long for the column is set smaller.
      const room = roll.clientWidth;
      const widths = lines.map((line) => line.scrollWidth);
      lines.forEach((line, i) => {
        if (widths[i] > room) line.style.fontSize = `${room / widths[i]}em`;
      });
      const centers = lines.map((line) => line.offsetTop + line.offsetHeight / 2);
      depths = rowOf.map((row) => centers[row]);
    },
    show(at, lit) {
      const stop = Math.min(stops.length - 1, Math.floor(at));
      const next = depths[Math.min(stops.length - 1, stop + 1)];
      const depth = depths[stop] + (at - stop) * (next - depths[stop]);
      roll.style.transform = `translateY(${middle - depth}px)`;

      const row = lit === null ? null : lines[rowOf[lit]];
      if (row !== litRow) {
        litRow?.classList.remove('lit');
        row?.classList.add('lit');
        litRow = row;
      }
      const { line } = stops[lit ?? stop];
      part.textContent = file.parts[file.lines[line].part];
      part.style.color = colorToCss(lineColor(file, line));
    },
  };
}
