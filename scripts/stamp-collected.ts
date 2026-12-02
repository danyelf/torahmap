/**
 * Record when a map's source was last taken, in apps/<map>/src/collected.json, which the
 * map's credits read when the site is built.
 *
 * Usage:
 *   node scripts/stamp-collected.ts <map> <source> [date]
 *
 * The date defaults to today. Anything Date can parse is accepted, so a script can pass an
 * HTTP Last-Modified header as it is.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function collectedFile(map: string): string {
  return join(ROOT, 'apps', map, 'src', 'collected.json');
}

/** `date` as YYYY-MM-DD in UTC; throws on a date that does not parse. */
export function isoDay(date: string | Date): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) throw new Error(`not a date: ${date}`);
  return d.toISOString().slice(0, 10);
}

/**
 * Set `source` in the dates file at `file`. Refuses a source the file doesn't already list, so
 * a typo cannot add one.
 */
export function stampCollected(file: string, source: string, date: string | Date = new Date()) {
  const dates = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
  if (!(source in dates)) {
    throw new Error(`${file} has no source "${source}"; it has ${Object.keys(dates).join(', ')}`);
  }
  dates[source] = isoDay(date);
  const sorted = Object.fromEntries(Object.entries(dates).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [map, source, date] = process.argv.slice(2);
  if (!map || !source) {
    console.error('Usage: node scripts/stamp-collected.ts <map> <source> [date]');
    process.exit(2);
  }
  try {
    stampCollected(collectedFile(map), source, date ?? new Date());
    console.log(`Collected: ${map} ${source} ${isoDay(date ?? new Date())}`);
  } catch (err) {
    console.error(`stamp-collected: ${(err as Error).message}`);
    process.exit(1);
  }
}
