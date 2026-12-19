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

function grownFor(n: number, settings = all) {
  const pointers = pointersWith(settings);
  const grown = liturgyOverlay.grownPointersFor!({
    items,
    settings,
    data,
    focus: { hovered: items[n - 1], pinned: null },
  });
  return grown.map(({ index }) => pointers[index]);
}

const hops = (list: ReturnType<typeof pointersWith>) => list.map(({ from, to }) => [from, to]);

describe('Liturgy overlay pointers', () => {
  it('rests on one stub from each line to the next, from and to the first verse of a run', () => {
    expect(hops(pointersWith(all).filter((p) => p.length))).toEqual([hop(1, 3), hop(5, 9)]);
  });

  it("grows, for any verse of a run, a pointer in from the line before, arrowhead at the run's first verse, and one on to the next", () => {
    for (const n of [5, 6, 7]) {
      const grown = grownFor(n);
      expect(hops(grown)).toEqual([hop(5, 1), hop(5, 9)]);
      expect(grown.map((p) => !!p.arrowAtStart)).toEqual([true, false]);
    }
  });

  it('draws a hop as one curve from either end', () => {
    const [out] = grownFor(1);
    const [back] = grownFor(3);
    expect([back.from, back.to]).toEqual([out.to, out.from]);
    expect(back.bow).toBe(-out.bow!);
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
    expect(hops(grownFor(5, firstPart))).toEqual([hop(5, 1)]);
    expect(grownFor(9, firstPart)).toEqual([]);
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
