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
  const { parts, text, lines }: ServiceFile = shipped(SERVICE_FILE('shabbat-morning'));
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
    const outside = lines.flatMap((line) =>
      line.places.filter(({ at, marked }) =>
        [at, ...marked].some((i) => !(i in text[line.text].words)),
      ),
    );
    expect(outside).toEqual([]);
  });

  it('quotes in the order said', () => {
    const at = lines.flatMap((line) => line.places.map((place) => [line.text, place.at]));
    expect(at).toEqual([...at].sort(([a, i], [b, j]) => a - b || i - j));
  });
});
