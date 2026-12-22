/**
 * Generates public/data/text-dating.json, an era and a note for each verse, from the ranges in
 * data/text-dating-source.json, whose format is in data/text-dating-README.md.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  ERAS,
  type EraId,
  type TextDatingFile,
} from '@torahmap/tanakh/overlays/text-dating/data.ts';
import type { Book } from '@torahmap/tanakh/types.ts';

export interface SourceEntry {
  book: string;
  chapters: string;
  verses: string;
  era: string;
  note: string;
  citation?: string;
}

interface TanakhStructure {
  books: Array<Pick<Book, 'name' | 'chapters'>>;
}

/** The numbers `range` names, out of 1 to `count`: "all", "5", "1-11", "6-end" or "1-4,6-21". */
function parseRange(range: string, count: number): number[] {
  if (range === 'all') return parseRange('1-end', count);

  return range.split(',').flatMap((part) => {
    const match = part.trim().match(/^(\d+)(?:-(\d+|end))?$/);
    const start = Number(match?.[1]);
    const end = match?.[2] === 'end' ? count : Number(match?.[2] ?? start);
    if (!match || start < 1 || end > count || start > end) {
      throw new Error(`Invalid range "${range}" (there are ${count})`);
    }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  });
}

function eraId(era: string): EraId {
  const known = ERAS.find(({ id }) => id === era);
  if (!known) throw new Error(`Unknown era "${era}"`);
  return known.id;
}

const age = (era: EraId): number => ERAS.findIndex(({ id }) => id === era);

/** Where two entries cover a verse the earlier era wins; two in the same era are a mistake. */
export function placeVerses(entries: SourceEntry[], structure: TanakhStructure): TextDatingFile {
  const notes: string[] = [];
  const books: TextDatingFile['books'] = {};

  for (const entry of entries) {
    const chapterLengths = structure.books.find(({ name }) => name === entry.book)?.chapters;
    if (!chapterLengths) throw new Error(`Book not found: ${entry.book}`);

    const era = eraId(entry.era);
    const note = entry.citation ? `${entry.note} [Source](${entry.citation})` : entry.note;
    if (!notes.includes(note)) notes.push(note);
    const placing = { e: era, n: notes.indexOf(note) };

    const book = (books[entry.book] ??= chapterLengths.map((length) =>
      Array.from({ length }, () => null),
    ));
    for (const chapter of parseRange(entry.chapters, chapterLengths.length)) {
      const verses = book[chapter - 1];
      for (const verse of parseRange(entry.verses, verses.length)) {
        const existing = verses[verse - 1];
        if (existing?.e === era) {
          throw new Error(`Two ${era} entries cover ${entry.book} ${chapter}:${verse}`);
        }
        if (!existing || age(era) < age(existing.e)) verses[verse - 1] = placing;
      }
    }
  }

  return { notes, books };
}

async function main() {
  const readJson = async (path: string) =>
    JSON.parse(await readFile(new URL(path, import.meta.url), 'utf-8'));
  const entries: SourceEntry[] = await readJson('../data/text-dating-source.json');
  const structure: TanakhStructure = await readJson('../public/data/tanakh-structure.json');

  const placed = placeVerses(entries, structure);
  const output = new URL('../public/data/text-dating.json', import.meta.url);
  await writeFile(output, JSON.stringify(placed, null, 2));

  const verses = Object.values(placed.books).flat(2);
  for (const { id } of ERAS) {
    console.log(`${id}: ${verses.filter((verse) => verse?.e === id).length} verses`);
  }
  console.log(`Wrote ${output.pathname}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
