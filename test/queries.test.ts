// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { columns, EVENTS, RETIRED_EVENTS, type EventName } from '@torahmap/telemetry';

const dir = join(__dirname, '../scripts/telemetry');
const queries = readdirSync(dir).filter((f) => f.endsWith('.sql'));

// An alias that reads one column across events, naming the field it holds for each; undefined
// where an event has no such column.
const ALIASES: Record<string, Partial<Record<EventName, string | undefined>>> = {
  error_source: { error: 'source', page_view: 'story_stop', visit_end: undefined },
  error_message: { error: 'message', page_view: 'referrer', visit_end: undefined },
  choice_or_id: { word_menu_open: 'id', word_search: 'choice' },
  // blob6 of every event that has one: the first thing the event names.
  detail: {
    page_view: 'story_stop',
    story_stop: 'stop_id',
    story_exit: 'stop_id',
    story_return: 'stop_id',
    view_settled: 'area',
    overlay_switch: 'overlay',
    overlay_pick: 'overlay',
    search_execute: 'term',
    square_click: 'id',
    go_to: 'typed',
    word_menu_open: 'word',
    word_search: 'word',
    link_out: 'id',
    share: 'how',
    menu: 'state',
    error: 'source',
    load_timing: 'connection',
    webgl_missing: 'browser',
  },
};

function eventsRead(sql: string): string[] {
  const equal = [...sql.matchAll(/\bblob1\s*=\s*'(\w+)'/gi)].map((m) => m[1]);
  const lists = [...sql.matchAll(/\bblob1\s+IN\s*\(([^)]*)\)/gi)].flatMap(
    (m) => m[1].match(/\w+/g) ?? [],
  );
  return [...equal, ...lists];
}

function references(sql: string) {
  // Inside a function call the name is in a comment, `max(double1 /* AS stop_number */)`:
  // Analytics Engine allows no alias there.
  return [...sql.matchAll(/\b(blob|double)(\d+)\b(?:\s+(?:\/\*\s*)?AS\s+(\w+))?/gi)].map((m) => ({
    text: m[0],
    kind: m[1].toLowerCase() === 'blob' ? ('blobs' as const) : ('doubles' as const),
    n: Number(m[2]),
    alias: m[3],
  }));
}

describe('telemetry queries', () => {
  it.each(queries)('%s reads each column by the name schema.ts gives it', (file) => {
    const sql = readFileSync(join(dir, file), 'utf8');
    const events = eventsRead(sql);
    expect(events.length).toBeGreaterThan(0);
    expect(sql).toContain('{{SITE}}');

    for (const read of events) {
      const event = RETIRED_EVENTS[read] ?? read;
      expect(EVENTS).toHaveProperty(event);
      for (const ref of references(sql)) {
        const actual = columns(event as EventName)[ref.kind][ref.n - 1];
        const fields = ALIASES[ref.alias] ?? {};
        const expected = event in fields ? fields[event as EventName] : (ref.alias ?? 'event');
        expect(actual, `${ref.text} in ${file} for ${event}`).toBe(expected);
      }
    }
  });

  it.each(queries)(
    '%s nests no subquery and names nothing inside a function call: Analytics Engine rejects both',
    (file) => {
      const sql = readFileSync(join(dir, file), 'utf8').replace(/\/\*.*?\*\//gs, '');
      expect((sql.match(/FROM\s*\(/gi) ?? []).length).toBeLessThanOrEqual(1);
      expect(sql).not.toMatch(/\w\([^()]*\sAS\s/i);
    },
  );

  it('query.sh expands {{SITE}} to rows whose host column equals the site', () => {
    const script = readFileSync(join(dir, 'query.sh'), 'utf8');
    const host = columns('page_view').blobs.indexOf('host') + 1;
    expect(host).toBeGreaterThan(0);
    expect(script).toMatch(new RegExp(`\\bsite="blob${host} IN \\('`));
    expect(script).toContain('s|{{SITE}}|$site|g');
  });
});
