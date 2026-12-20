import { describe, expect, it } from 'vitest';
import type { Prayer, Section, Service, Square, Structure } from '../src/data.ts';
import { computeLayout, type SentenceItem } from '../src/layout.ts';

const WIDTH = 12;
const MAX_ROWS = 48;

const squares = (count: number, rowAt: number[] = []): Square[] =>
  Array.from({ length: count }, (_, n) => ({
    id: '',
    piece: 0,
    repeats: 1,
    days: 1,
    ...(rowAt.includes(n) ? { row: true as const } : {}),
  }));
const prayer = (count: number, rowAt: number[] = []): Prayer => ({
  name: '',
  squares: squares(count, rowAt),
});
const section = (name: string, ...prayers: Prayer[]): Section => ({ name, prayers });
const service = (slug: string, ...sections: Section[]): Service => ({
  name: slug,
  slug,
  sections,
});
const structure = (...services: Service[]): Structure => ({ day: 'weekday', services });

// Ids are numbered within a service, in the order the prayers are built.
const renumbered = (s: Structure): Structure => {
  for (const sv of s.services) {
    let n = 0;
    for (const sc of sv.sections)
      for (const p of sc.prayers) for (const sq of p.squares) sq.id = `${sv.slug}.${n++}`;
  }
  return s;
};
const laid = (s: Structure) => computeLayout(renumbered(s));
const rowsOf = (items: SentenceItem[]) => [...new Set(items.map((i) => i.y))].sort((a, b) => a - b);
const columnsOf = (items: SentenceItem[]) =>
  [...new Set(items.map((i) => i.x))].sort((a, b) => a - b);

describe('computeLayout', () => {
  it('fills rows of 12, and starts a new row at a square marked row', () => {
    const { items } = laid(structure(service('a', section('S', prayer(30, [5])))));
    const perRow = new Map<number, number>();
    for (const i of items) perRow.set(i.y, (perRow.get(i.y) ?? 0) + 1);
    // 5 squares, then a new row of 12, 12, and 1.
    expect([...perRow.values()]).toEqual([5, 12, 12, 1]);
  });

  it('runs each row right to left', () => {
    const { items } = laid(structure(service('a', section('S', prayer(3)))));
    expect(items.map((i) => i.x)).toEqual(columnsOf(items).reverse());
  });

  it('breaks a column only between prayers, at the first that would pass 48 rows', () => {
    const rows = (n: number) => n * WIDTH;
    const { items } = laid(
      structure(service('a', section('S', prayer(rows(30)), prayer(rows(15)), prayer(rows(10))))),
    );
    const firstX = Math.max(...items.map((i) => i.x));
    const third = items.filter((i) => Number(i.id.split('.')[1]) >= rows(45));
    const stayed = items.filter((i) => i.x > firstX - WIDTH * 6);
    expect(stayed).toHaveLength(rows(45));
    expect(Math.max(...third.map((i) => i.x))).toBeLessThan(firstX - WIDTH * 6);
    expect(Math.min(...third.map((i) => i.y))).toBe(Math.min(...items.map((i) => i.y)));
  });

  it('keeps a prayer of 60 rows whole in one column', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(5 * WIDTH), prayer(60 * WIDTH)))),
    );
    const long = items.filter((i) => Number(i.id.split('.')[1]) >= 5 * WIDTH);
    expect(columnsOf(long)).toHaveLength(WIDTH);
    expect(rowsOf(long)).toHaveLength(60);
    expect(rowsOf(long).length).toBeGreaterThan(MAX_ROWS);
  });

  it('starts each later section one row below where its predecessor ended', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(30)), section('T', prayer(12)))),
    );
    const rows = rowsOf(items);
    const step = rows[1] - rows[0];
    const first = items.filter((i) => i.section.name === 'S');
    const second = items.filter((i) => i.section.name === 'T');
    expect(Math.min(...second.map((i) => i.y))).toBeCloseTo(
      Math.max(...first.map((i) => i.y)) + 2 * step,
    );
  });

  it('puts a section’s label where its first prayer lands, with no gap row above a new column', () => {
    const { items, books } = laid(
      structure(service('a', section('S', prayer(40 * WIDTH)), section('T', prayer(20 * WIDTH)))),
    );
    const first = items.find((i) => i.section.name === 'T')!;
    const label = books.find((b) => b.name === 'T')!;
    expect(label.maxX).toBe(first.x + first.size);
    expect(label.minY).toBe(first.y);
    expect(first.y).toBe(Math.min(...items.map((i) => i.y)));
    expect(first.x).toBeLessThan(Math.max(...items.map((i) => i.x)));
  });

  it('puts the second service to the left of every column of the first', () => {
    const { items } = laid(
      structure(
        service('a', section('S', prayer(40 * WIDTH), prayer(40 * WIDTH))),
        service('b', section('S', prayer(12))),
      ),
    );
    const xs = (slug: string) => items.filter((i) => i.service.slug === slug).map((i) => i.x);
    expect(Math.max(...xs('b'))).toBeLessThan(Math.min(...xs('a')));
  });

  it('gives every item its square’s id', () => {
    const { items } = laid(structure(service('a', section('S', prayer(20)))));
    expect(items.every((i) => i.id === i.square.id)).toBe(true);
  });

  it('labels each prayer of a service that is a single section', () => {
    const one = (name: string): Prayer => ({ ...prayer(3), name });
    const { books } = laid(structure(service('a', section('S', one('P'), one('Q'), one('R')))));
    expect(books.map((b) => [b.name, b.section])).toEqual([
      ['P', 'a'],
      ['Q', 'a'],
      ['R', 'a'],
    ]);
  });

  it('labels each section once, under its service', () => {
    const { books } = laid(
      structure(service('a', section('S', prayer(3)), section('T', prayer(3)))),
    );
    expect(books.map((b) => [b.name, b.section])).toEqual([
      ['S', 'a'],
      ['T', 'a'],
    ]);
  });
});
