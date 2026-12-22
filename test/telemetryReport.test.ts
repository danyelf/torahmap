import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const dir = join(__dirname, '../scripts/telemetry');

// The columns a query returns: the last word of each item in its outer SELECT.
function outputColumns(sql: string): string[] {
  const bare = sql.replace(/\/\*.*?\*\//gs, '');
  const list = bare.slice(bare.indexOf('SELECT') + 'SELECT'.length, bare.indexOf('FROM'));
  let depth = 0;
  const items = [''];
  for (const c of list) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) items.push('');
    else items[items.length - 1] += c;
  }
  return items.map((item) => item.trim().match(/\w+$/)![0]);
}

type Query = { name: string; sql: string; meta: object[]; data: object[] };

function drawPage(queries: Query[]) {
  const page = readFileSync(join(dir, 'report.html'), 'utf8');
  const [, body, script] = page.match(/<body>(.*)<script>(.*)<\/script>/s)!;
  document.body.innerHTML = body;
  const data = { fetched: '2026-01-02T00:00Z', days: 3, queries };
  new Function(script.replace('/*DATA*/ null', () => JSON.stringify(data)))();
}

it('draws a section for every query, so each link at the top leads somewhere', () => {
  const queries = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .map((file) => {
      const sql = readFileSync(join(dir, file), 'utf8');
      const names = outputColumns(sql);
      return {
        name: file.replace('.sql', ''),
        sql,
        meta: names.map((name, i) => ({
          name,
          type: i === names.length - 1 ? 'Float64' : 'String',
        })),
        data: [
          Object.fromEntries(names.map((n) => [n, n === 'day' ? '2026-01-02 00:00:00' : '1'])),
        ],
      };
    });
  drawPage(queries);

  const links = [...document.querySelectorAll('nav a')].map((a) =>
    a.getAttribute('href')!.slice(1),
  );
  expect(links).toEqual(queries.map((q) => q.name));
  for (const id of links) expect(document.getElementById(id), id).not.toBeNull();
  // What a chart shows for a column its query does not return.
  expect(document.body.innerHTML).not.toMatch(/undefined|NaN/);
});

it("keeps the place of a story stop that was nobody's furthest", () => {
  const row = (furthest_stop: number) => ({ story: 'tour', furthest_stop, visits: 3 });
  drawPage([
    {
      name: 'story-reach',
      sql: '',
      meta: [
        { name: 'story', type: 'String' },
        { name: 'furthest_stop', type: 'Float64' },
        { name: 'visits', type: 'Float64' },
      ],
      data: [row(1), row(2), row(7)],
    },
  ]);
  const [one, two, seven] = [...document.querySelectorAll('#story-reach svg path')].map((bar) =>
    Number(bar.getAttribute('d')!.match(/^M([\d.]+)/)![1]),
  );
  expect((seven - one) / (two - one)).toBeCloseTo(6);
});
