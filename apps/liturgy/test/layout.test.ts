import { describe, expect, it } from 'vitest';
import type { Prayer, Section, Service, Square, Structure } from '../src/data.ts';
import { computeLayout, nameRows, type SentenceItem } from '../src/layout.ts';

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
  he: '',
  squares: squares(count, rowAt),
});
const section = (name: string, ...prayers: Prayer[]): Section => ({ name, he: 'שם', prayers });
const service = (slug: string, ...sections: Section[]): Service => ({
  name: slug,
  he: 'שם',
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

  it('sets a refrain apart, two squares after its stanzas, on their row', () => {
    const stanzas = prayer(4, [2]);
    stanzas.squares[1].refrain = true;
    stanzas.squares[3].refrain = true;
    const { items } = laid(structure(service('a', section('S', stanzas))));
    const [first, refrain, next, second] = items;
    expect(refrain.y).toBe(first.y);
    expect(first.x - refrain.x).toBe(3 * 6);
    expect(next.y).toBeGreaterThan(first.y);
    expect(next.x - second.x).toBe(3 * 6);
  });

  it('runs each row right to left', () => {
    const { items } = laid(structure(service('a', section('S', prayer(3)))));
    expect(items.map((i) => i.x)).toEqual(columnsOf(items).reverse());
  });

  it('shares a section longer than a column evenly over two, breaking between prayers', () => {
    const rows = (n: number) => n * WIDTH;
    const { items } = laid(
      structure(service('a', section('S', prayer(rows(30)), prayer(rows(15)), prayer(rows(10))))),
    );
    const firstColumn = Math.max(...items.map((i) => i.x));
    const inFirst = items.filter((i) => i.x > firstColumn - WIDTH * 6);
    expect(inFirst).toHaveLength(rows(30));
  });

  it('breaks a long prayer between its paragraphs to balance its columns', () => {
    const long = prayer(60 * WIDTH);
    long.squares.forEach((square, n) => {
      if (n % (10 * WIDTH) === 0) square.row = true;
    });
    const { items } = laid(structure(service('a', section('S', long))));
    const right = Math.max(...items.map((i) => i.x));
    const inFirst = items.filter((i) => i.x > right - WIDTH * 6);
    expect(inFirst).toHaveLength(30 * WIDTH);
  });

  it('starts a section that does not fit what is left of a column at the top of the next', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(40 * WIDTH)), section('T', prayer(20 * WIDTH)))),
    );
    const columnOf = (name: string) =>
      new Set(
        items
          .filter((i) => i.section.name === name)
          .map((i) => i.x > Math.max(...items.map((j) => j.x)) - WIDTH * 6),
      );
    expect([...columnOf('S')]).toEqual([true]);
    expect([...columnOf('T')]).toEqual([false]);
  });

  it('sets an opener apart, two squares before the stanza it opens', () => {
    const stanza = prayer(3);
    stanza.squares[0].opener = true;
    const [opener, first] = laid(structure(service('a', section('S', stanza)))).items;
    expect(opener.y).toBe(first.y);
    expect(opener.x - first.x).toBe(3 * 6);
  });

  it('breaks a long section where a column would run past 48 rows, however its paragraphs fall', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(90 * WIDTH, [0, 30 * WIDTH, 60 * WIDTH])))),
    );
    const tallest = Math.max(
      ...columnsOf(items).map((x) => rowsOf(items.filter((i) => i.x === x)).length),
    );
    expect(tallest).toBeLessThanOrEqual(MAX_ROWS);
  });

  it('keeps a paragraph of 60 rows whole in one column', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(5 * WIDTH), prayer(60 * WIDTH)))),
    );
    const long = items.filter((i) => Number(i.id.split('.')[1]) >= 5 * WIDTH);
    expect(columnsOf(long)).toHaveLength(WIDTH);
    expect(rowsOf(long)).toHaveLength(60);
    expect(rowsOf(long).length).toBeGreaterThan(MAX_ROWS);
  });

  it('starts each later section below a blank row and the rows its name takes', () => {
    const { items } = laid(
      structure(service('a', section('S', prayer(30)), section('T', prayer(12)))),
    );
    const first = items.filter((i) => i.section.name === 'S');
    const second = items.filter((i) => i.section.name === 'T');
    const rows = 1 + nameRows(second[0].section, 'section');
    expect(Math.min(...second.map((i) => i.y))).toBe(
      Math.max(...first.map((i) => i.y)) + (rows + 1) * 6,
    );
  });

  it('sets a prayer with no name below a blank row, apart from the named one before it', () => {
    const named = { ...prayer(WIDTH), name: 'P', he: 'שם' };
    const { items } = laid(structure(service('a', section('S', named, prayer(WIDTH)))));
    const [first, second] = rowsOf(items);
    expect(second - first).toBe(2 * 6);
  });

  it('sets a section’s name in the rows above its first, with no blank row atop a new column', () => {
    const { items, names } = laid(
      structure(service('a', section('S', prayer(40 * WIDTH)), section('T', prayer(20 * WIDTH)))),
    );
    const first = items.find((i) => i.section.name === 'T')!;
    const name = names.find((n) => n.en === 'T')!;
    expect(name.x + name.width).toBe(first.x + first.size);
    expect(name.y).toBe(first.y);
    expect(first.y).toBe(nameRows(first.section, 'section') * 6);
    expect(first.x).toBeLessThan(Math.max(...items.map((i) => i.x)));
  });

  it('gives a longer name more rows', () => {
    expect(nameRows({ name: 'Kedusha', he: 'קדושה' }, 'section')).toBe(1);
    expect(
      nameRows(
        { name: 'The Interpretive Principles of Rabbi Yishmael', he: 'ברייתא דרבי ישמעאל' },
        'section',
      ),
    ).toBeGreaterThan(1);
  });

  it('wraps a name between its Hebrew and English before inside either', () => {
    const line = nameRows({ name: 'Kedusha', he: 'קדושה' }, 'section');
    expect(nameRows({ name: 'Reading of the Torah', he: 'קריאת התורה' }, 'section')).toBe(2 * line);
  });

  it('keeps one row for a name that just fits on one line', () => {
    expect(nameRows({ name: "Mourner's Kaddish", he: 'קדיש יתום' }, 'prayer')).toBe(1);
  });

  it('names a service beside its band, right of the map, and starts the band at its name', () => {
    const { items, names, bounds } = laid(
      structure(
        service('a', section('S', prayer(12))),
        service('b', section('T', prayer(12)), section('U', prayer(12))),
      ),
    );
    const name = names.find((n) => n.kind === 'service' && n.en === 'b')!;
    const band = items.filter((i) => i.service.slug === 'b');
    const sectionName = names.find((n) => n.en === 'T')!;
    expect(name.x).toBeGreaterThan(bounds.width);
    expect(name.y).toBe(sectionName.y - nameRows(band[0].section, 'section') * 6);
    expect(name.width).toBe(Math.max(...band.map((i) => i.y + i.size)) - name.y);
  });

  it('puts the second service below the first, both starting at the right', () => {
    const { items } = laid(
      structure(
        service('a', section('S', prayer(40 * WIDTH), prayer(40 * WIDTH))),
        service('b', section('S', prayer(12))),
      ),
    );
    const of = (slug: string) => items.filter((i) => i.service.slug === slug);
    expect(Math.min(...of('b').map((i) => i.y))).toBeGreaterThan(
      Math.max(...of('a').map((i) => i.y)),
    );
    expect(Math.max(...of('b').map((i) => i.x))).toBe(Math.max(...of('a').map((i) => i.x)));
  });

  it('gives every item its square’s id', () => {
    const { items } = laid(structure(service('a', section('S', prayer(20)))));
    expect(items.every((i) => i.id === i.square.id)).toBe(true);
  });

  it('names each prayer of a service that is a single section, and the service', () => {
    const one = (name: string): Prayer => ({ ...prayer(3), name, he: 'שם' });
    const { names } = laid(structure(service('a', section('S', one('P'), one('Q'), one('R')))));
    expect(names.map((n) => n.en)).toEqual(['a', 'P', 'Q', 'R']);
  });

  it('names each section once, each named prayer in it, and no unnamed prayer', () => {
    const named = { ...prayer(3), name: 'P', he: 'שם' };
    const { names } = laid(
      structure(service('a', section('S', prayer(3), named), section('T', prayer(3)))),
    );
    expect(names.map((n) => [n.en, n.kind])).toEqual([
      ['a', 'service'],
      ['S', 'section'],
      ['P', 'prayer'],
      ['T', 'section'],
    ]);
  });

  it("does not name a section's first prayer again when it has the section's name", () => {
    const { names } = laid(
      structure(
        service('a', section('S', { ...prayer(3), name: 'S', he: 'שם' }), section('T', prayer(3))),
      ),
    );
    expect(names.map((n) => n.en)).toEqual(['a', 'S', 'T']);
  });
});
