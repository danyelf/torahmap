import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { liturgyOverlay, type LiturgySettings } from '../../../src/overlays/liturgy';
import { LITURGY_FILE, type LiturgyFile } from '../../../src/overlays/liturgy/data';
import { createVerses } from '../../helpers/fixtures';
import { squareCenter } from '@torahmap/engine';
import { LITURGY_HEARD_UP_TO } from '@torahmap/overlay-catalog';
import { parseVerseId } from '@torahmap/link/tanakh';

const items = createVerses(10);
const id = (n: number) => items[n - 1].id;

// Three lines: verse 1; then verse 3 and verses 5 to 7, a whole psalm; then, in the second part,
// verse 9.
const liturgy: LiturgyFile = {
  parts: ['One', 'Two'],
  lines: [
    { part: 0, section: 'A', line: 1, opening: 'א', verses: [id(1)] },
    { part: 0, section: 'B', line: 1, opening: 'ב', verses: [id(3), id(5), id(6), id(7)] },
    { part: 1, section: 'C', line: 1, opening: '', verses: [id(9)] },
  ],
};
const data = { liturgy };
const all: LiturgySettings = { upto: 'all' };
const firstPart: LiturgySettings = { upto: LITURGY_HEARD_UP_TO[0] };
const pointersWith = (settings: LiturgySettings) =>
  liturgyOverlay.pointersFor!({ items, settings, data });
const at = (n: number) => squareCenter(items[n - 1]);
const hop = (from: number, to: number) => [at(from), at(to)];

function grownAt(n: number, settings = all) {
  return liturgyOverlay.grownPointersFor!({
    items,
    settings,
    data,
    focus: { hovered: null, pinned: items[n - 1] },
  });
}

function grownFor(n: number, settings = all) {
  const pointers = pointersWith(settings);
  return grownAt(n, settings).map(({ index }) => pointers[index]);
}

const hops = (list: ReturnType<typeof pointersWith>) => list.map(({ from, to }) => [from, to]);

describe('Liturgy overlay pointers', () => {
  it('rests on one stub from each line to the next, from and to the first verse of a run', () => {
    expect(hops(pointersWith(all).filter((p) => p.length))).toEqual([hop(1, 3), hop(5, 9)]);
  });

  it("grows, for any verse of a run, a hop in from the line before to the run's first verse, and one on to the next, each ending in an arrowhead", () => {
    for (const n of [5, 6, 7]) {
      const grown = grownFor(n);
      expect(hops(grown)).toEqual([hop(1, 5), hop(5, 9)]);
      expect(grown.every((p) => p.arrowAtEnd && !p.arrowAtStart)).toBe(true);
    }
  });

  it('grows the same pointer for a hop from either end', () => {
    const [out] = grownAt(1);
    const [into] = grownAt(3);
    expect(into.index).toBe(out.index);
  });

  it('grows pointers all the way', () => {
    for (const n of [1, 3, 5, 9]) {
      expect(grownFor(n).length).toBeGreaterThan(0);
      for (const p of grownFor(n)) expect(p.reach).toBe(1);
    }
  });

  it('grows nothing for a verse the service does not quote', () => {
    expect(grownFor(2)).toEqual([]);
  });

  it('heard up to a part, draws no pointer to a later line', () => {
    expect(hops(pointersWith(firstPart).filter((p) => p.length))).toEqual([hop(1, 3)]);
    expect(hops(grownFor(5, firstPart))).toEqual([hop(1, 5)]);
    expect(grownFor(9, firstPart)).toEqual([]);
  });
});

describe('Liturgy overlay pointers at a story stop', () => {
  // Verse 1 is said again as a fourth line, after verse 9.
  const again: LiturgyFile = {
    ...liturgy,
    lines: [...liturgy.lines, { part: 1, section: 'D', line: 1, opening: '', verses: [id(1)] }],
  };
  const atStop = (n: number, line: number, file = again) => {
    const settings = { upto: 'all' as const, line };
    const pointers = liturgyOverlay.pointersFor!({ items, settings, data: { liturgy: file } });
    return liturgyOverlay.grownPointersFor!({
      items,
      settings,
      data: { liturgy: file },
      focus: { hovered: null, pinned: items[n - 1] },
    }).map(({ index, opacity }) => ({ hop: [pointers[index].from, pointers[index].to], opacity }));
  };
  const opacityOf = (grown: ReturnType<typeof atStop>, from: number, to: number) =>
    grown.find((g) => JSON.stringify(g.hop) === JSON.stringify(hop(from, to)))?.opacity;

  it('grows the hop that arrived at the line in full, and not the one on to the next line', () => {
    const grown = atStop(5, 1);
    expect(opacityOf(grown, 1, 5)).toBe(1);
    expect(opacityOf(grown, 5, 9)).toBeUndefined();
  });

  it('keeps the hop that arrived at the line before, fainter', () => {
    const grown = atStop(9, 2);
    expect(opacityOf(grown, 9, 1)).toBeUndefined();
    expect(opacityOf(grown, 5, 9)).toBe(1);
    expect(opacityOf(grown, 1, 3)).toBeLessThan(1);
  });

  it("dims the hops of the verse's other lines", () => {
    const grown = atStop(1, 3);
    expect(opacityOf(grown, 9, 1)).toBe(1);
    expect(opacityOf(grown, 1, 3)).toBeLessThan(opacityOf(grown, 9, 1)!);
  });

  it('grows every hop of the verse in full where the line does not quote it', () => {
    expect(atStop(1, 1).every((g) => g.opacity === 1)).toBe(true);
  });
});

describe('Liturgy overlay colors', () => {
  const colors = (settings: LiturgySettings, file = liturgy) =>
    liturgyOverlay.pictureFor!({
      items,
      settings,
      data: { liturgy: file },
      focus: { hovered: null, pinned: null },
    }).colors;

  it('heard up to a part, colors a verse first heard after it as one the service does not quote', () => {
    const withoutLast = { ...liturgy, lines: liturgy.lines.slice(0, 2) };
    expect(colors(firstPart)).toEqual(colors(all, withoutLast));
    expect(colors(firstPart)).not.toEqual(colors(all));
  });
});

describe('Liturgy overlay panel', () => {
  const rowsFor = (n: number | null, settings = all) => {
    const panel = document.createElement('div');
    const traveled: string[] = [];
    const verse = n === null ? null : items[n - 1];
    liturgyOverlay.renderFocus!(panel, verse, null, settings, data, (to) => traveled.push(to));
    const buttons = [...panel.querySelectorAll('button')];
    buttons.forEach((b) => b.click());
    return traveled;
  };

  it('lists, for a verse of a run, the line before, its run and the line after, each traveling to where its pointer ends', () => {
    expect(rowsFor(6)).toEqual([id(1), id(5), id(9)]);
    expect(rowsFor(3)).toEqual([id(1), id(3), id(9)]);
  });

  it('has no line before the first or after the last heard', () => {
    expect(rowsFor(1)).toEqual([id(1), id(3)]);
    expect(rowsFor(9)).toEqual([id(5), id(9)]);
    expect(rowsFor(6, firstPart)).toEqual([id(1), id(5)]);
  });

  it('is empty for a verse the service does not quote, or not by the part heard up to', () => {
    expect(rowsFor(2)).toEqual([]);
    expect(rowsFor(9, firstPart)).toEqual([]);
  });
});

describe('Liturgy overlay popup', () => {
  const info = (n: number, settings = all) =>
    liturgyOverlay.renderSidebarInfo!(items[n - 1], false, settings, data);

  it('has a row for each line that quotes the verse, with its opening words', () => {
    expect(info(6)!.children).toHaveLength(1);
    expect(info(6)!.querySelector('[lang="he"]')!.textContent).toBe('ב');
  });

  it('has nothing for a verse not heard', () => {
    expect(info(2)).toBeNull();
    expect(info(9, firstPart)).toBeNull();
  });
});

describe('The shipped Liturgy file', () => {
  const dataDir = path.join(process.cwd(), 'public', 'data');
  const file = JSON.parse(
    fs.readFileSync(path.join(dataDir, LITURGY_FILE), 'utf-8'),
  ) as LiturgyFile;
  const structure = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'tanakh-structure.json'), 'utf-8'),
  ) as { books: { name: string; chapters: number[] }[] };
  const chapters = new Map(structure.books.map((b) => [b.name, b.chapters]));

  it('has a part for each setting of heard up to but the whole service', () => {
    expect(file.parts).toHaveLength(LITURGY_HEARD_UP_TO.length - 1);
  });

  it('quotes only verses the Tanakh has', () => {
    for (const verse of file.lines.flatMap((l) => l.verses)) {
      const at = parseVerseId(verse);
      expect(at && chapters.get(at.book)?.[at.chapter - 1], verse).toBeGreaterThanOrEqual(
        at?.verse ?? Infinity,
      );
    }
  });

  it('keeps its lines in the order of the parts', () => {
    const parts = file.lines.map((l) => l.part);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
  });
});
