// @vitest-environment node
// The shipped list of verses the Talmud cites, against the shipped texts and the links it makes.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import {
  STRUCTURE_FILE,
  textsFile,
  VERSES_FILE,
  type CitedVerses,
  type TalmudStructure,
  type TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { talmudId } from '@torahmap/talmud/layout.ts';
import { segmentLink } from '@torahmap/talmud/verses.ts';

const DATA = resolve(__dirname, '../public/data');
const read = (path: string) => JSON.parse(readFileSync(join(DATA, path), 'utf8'));

it('links each verse to exactly the segments that cite it', () => {
  const { tractates }: TalmudStructure = read(STRUCTURE_FILE);
  const citing = new Set<string>();
  for (const { name, amudim } of tractates) {
    const text: TalmudTractateText = read(textsFile(name));
    for (const by of [text.citations, text.englishCitations]) {
      for (const [ai, segments] of Object.entries(by)) {
        const { daf, amud } = amudim[Number(ai)];
        for (const [si, citations] of Object.entries(segments)) {
          const id = talmudId({ tractate: name, daf, amud, segment: Number(si) + 1 });
          for (const { verse } of citations) citing.add(`${verse} ${id}`);
        }
      }
    }
  }
  const { tractates: names, cited }: CitedVerses = read(VERSES_FILE);
  const linked = Object.entries(cited).flatMap(([verse, passages]) =>
    Object.entries(passages).flatMap(([t, places]) =>
      places.map((place) => {
        const link = new URL(segmentLink(names[Number(t)], place, true));
        return `${verse} ${link.searchParams.get('at')}`;
      }),
    ),
  );
  expect(linked.length).toBeGreaterThan(0);
  expect(linked.sort()).toEqual([...citing].sort());
});
