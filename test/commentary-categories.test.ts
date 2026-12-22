// @vitest-environment node
// The categories other texts' links to the References overlay name.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { TALMUD_CATEGORY } from '@torahmap/talmud/text.ts';

type Counts = Record<string, Record<string, Record<string, { categories: object }>>>;
const COUNTS = resolve(__dirname, '../public/data/overlays/commentary/counts.json');
const counts: Counts = JSON.parse(readFileSync(COUNTS, 'utf8'));

const categories = new Set(
  Object.values(counts)
    .flatMap((book) => Object.values(book))
    .flatMap((chapter) => Object.values(chapter))
    .flatMap((verse) => Object.keys(verse.categories)),
);

it('the commentary data counts the Talmud’s', () => {
  expect(categories).toContain(TALMUD_CATEGORY);
});
