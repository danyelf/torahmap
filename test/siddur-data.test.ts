import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { indexItems } from '@torahmap/engine';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';

const shipped = (path: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../public/data', path), 'utf8'));

describe('the Shabbat morning service', () => {
  const { parts, lines }: ServiceFile = shipped(SERVICE_FILE('shabbat-morning'));
  const places = lines.flatMap((line) => line.places);

  it('names only verses on the map', () => {
    const { find } = indexItems(computeLayout(shipped(STRUCTURE_FILE)));
    const unknown = places.flatMap(({ verses }) => verses).filter((id) => !find(id));
    expect(unknown).toEqual([]);
  });

  it('gives every line a place and every place a verse', () => {
    expect(lines.filter((line) => line.places.length === 0)).toEqual([]);
    expect(places.filter(({ verses }) => verses.length === 0)).toEqual([]);
  });

  it('says its parts in order, each of them', () => {
    const said = lines.map(({ part }) => part);
    expect(said).toEqual([...said].sort((a, b) => a - b));
    expect([...new Set(said)]).toEqual(parts.map((_, i) => i));
  });

  it('marks only words it holds', () => {
    const outside = places.filter(({ words, marked }) => marked.some((i) => !(i in words)));
    expect(outside).toEqual([]);
  });
});
