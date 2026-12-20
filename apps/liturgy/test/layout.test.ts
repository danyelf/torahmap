import { describe, expect, it } from 'vitest';
import type { Prayer, Section, Service, Square, Structure } from '../src/data.ts';
import { computeLayout, type SentenceItem } from '../src/layout.ts';

const WIDTH = 12;
const MAX_ROWS = 48;

const squares = (slug: string, count: number, rowAt: number[] = []): Square[] =>
  Array.from({ length: count }, (_, n) => ({
    id: `${slug}.${n}`,
    piece: 0,
    repeats: 1,
    days: 1,
    ...(rowAt.includes(n) ? { row: true as const } : {}),
  }));
const prayer = (slug: string, count: number, rowAt: number[] = []): Prayer => ({
  name: '',
  squares: squares(slug, count, rowAt),
});
const section = (name: string, ...prayers: Prayer[]): Section => ({ name, prayers });
const service = (slug: string, ...sections: Section[]): Service => ({
  name: slug,
  slug,
  sections,
});
const structure = (...services: Service[]): Structure => ({ day: 'weekday', services });

// Ids are numbered within a service, so a test numbers its squares by building prayers in order.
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
    const { items } = laid(structure(service('a', section('S', prayer('a', 30, [5])))));
    const perRow = new Map<number, number>();
    for (const i of items) perRow.set(i.y, (perRow.get(i.y) ?? 0) + 1);
    // 5 squares, then a new row of 12, 12, and 1.
    expect([...perRow.values()]).toEqual([5, 12, 12, 1]);
  });

  it('breaks a column only between prayers, at the first that would pass 48 rows', () => {
    const rows = (n: number) => n * WIDTH;
    const { items } = laid(
      structure(
        service(
          'a',
          section('S', prayer('a', rows(30)), prayer('a', rows(15)), prayer('a', rows(10))),
        ),
      ),
    );
    const firstX = Math.min(...items.map((i) => i.x));
    const third = items.filter((i) => Number(i.id.split('.')[1]) >= rows(45));
    const stayed = items.filter((i) => i.x < firstX + WIDTH * 6);
    expect(stayed).toHaveLength(rows(45));
    expect(Math.min(...third.map((i) => i.x))).toBeGreaterThan(firstX + WIDTH * 6);
    expect(Math.min(...third.map((i) => i.y))).toBe(Math.min(...items.map((i) => i.y)));
  });

  it('keeps a prayer of 60 rows whole in one column', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer('a', 5 * WIDTH), prayer('a', 60 * WIDTH)))),
    );
    const long = items.filter((i) => Number(i.id.split('.')[1]) >= 5 * WIDTH);
    expect(columnsOf(long)).toHaveLength(WIDTH);
    expect(rowsOf(long)).toHaveLength(60);
    expect(rowsOf(long).length).toBeGreaterThan(MAX_ROWS);
  });

  it('starts each later section one row below where its predecessor ended', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer('a', 30)), section('T', prayer('a', 12)))),
    );
    const rows = rowsOf(items);
    const step = rows[1] - rows[0];
    const first = items.filter((i) => i.section.name === 'S');
    const second = items.filter((i) => i.section.name === 'T');
    expect(Math.min(...second.map((i) => i.y))).toBeCloseTo(
      Math.max(...first.map((i) => i.y)) + 2 * step,
    );
  });

  it('puts the second service to the right of every column of the first', () => {
    const { items } = laid(
      structure(
        service('a', section('S', prayer('a', 40 * WIDTH), prayer('a', 40 * WIDTH))),
        service('b', section('S', prayer('b', 12))),
      ),
    );
    const right = (slug: string) => items.filter((i) => i.service.slug === slug).map((i) => i.x);
    expect(Math.min(...right('b'))).toBeGreaterThan(Math.max(...right('a')));
  });

  it('gives every item its square’s id', () => {
    const { items } = laid(structure(service('a', section('S', prayer('a', 20)))));
    expect(items.every((i) => i.id === i.square.id)).toBe(true);
  });

  it('labels each section once, under its service', () => {
    const { books } = laid(
      structure(service('a', section('S', prayer('a', 3)), section('T', prayer('a', 3)))),
    );
    expect(books.map((b) => [b.name, b.section])).toEqual([
      ['S', 'a'],
      ['T', 'a'],
    ]);
  });
});
