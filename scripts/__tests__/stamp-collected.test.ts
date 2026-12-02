import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stampCollected } from '../stamp-collected.ts';

function datesFile(dates: Record<string, string>): string {
  const file = join(mkdtempSync(join(tmpdir(), 'collected-')), 'collected.json');
  writeFileSync(file, JSON.stringify(dates));
  return file;
}

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;

describe('stampCollected', () => {
  it('sets one source and leaves the others', () => {
    const file = datesFile({ b: '2026-01-01', a: '2026-02-01' });
    stampCollected(file, 'b', '2026-12-01');
    expect(read(file)).toEqual({ a: '2026-02-01', b: '2026-12-01' });
    expect(Object.keys(read(file))).toEqual(['a', 'b']);
  });

  it('reads an HTTP Last-Modified date as its day', () => {
    const file = datesFile({ links: '2026-01-01' });
    stampCollected(file, 'links', 'Sun, 01 Nov 2026 04:12:00 GMT');
    expect(read(file).links).toBe('2026-11-01');
  });

  it('refuses a source the file does not list, and a date that does not parse', () => {
    const file = datesFile({ a: '2026-01-01' });
    expect(() => stampCollected(file, 'typo', '2026-12-01')).toThrow();
    expect(() => stampCollected(file, 'a', 'soon')).toThrow();
    expect(read(file)).toEqual({ a: '2026-01-01' });
  });
});
