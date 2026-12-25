/**
 * Writes the Echoes overlay's file, the echoes between verses anywhere, from the bundled verse
 * texts and the search's parse of them.
 *
 * Run with: pnpm exec tsx scripts/overlays/echoes/generate.ts
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { verseId } from '@torahmap/link/tanakh';
import { TEXTS_FILE, type VerseTexts } from '@torahmap/tanakh/verseTexts.ts';
import { SEARCH_FILES } from '@torahmap/tanakh/search/data.ts';
import { ECHOES_FILE, type EchoesFile } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { dictionaryWords, type ParseAndLexicon } from '@torahmap/tanakh/overlays/echoes/words.ts';
import { echoesAnywhere, type Book } from './echoes.ts';

const DATA = join(import.meta.dirname, '../../../public/data');

const read = (path: string) => JSON.parse(readFileSync(join(DATA, path), 'utf8'));

/** The parse and the lexicon the search ships. */
export function readDictionary(): ParseAndLexicon {
  return { parse: read(SEARCH_FILES.parse.optional), lexicon: read(SEARCH_FILES.lexicon) };
}

/** A word as `dictionaryWords` gives it, in English: "in-house" for בבית. */
export function gloss({ lexicon }: ParseAndLexicon, word: string): string {
  return /^[\d+]+$/.test(word)
    ? word
        .split('+')
        .map((id) => lexicon.lexemes[Number(id)][2])
        .join('-')
    : word;
}

const byNumber = (a: string, b: string): number => Number(a) - Number(b);

/**
 * Every book, its verses in reading order, as dictionary words, or as spellings without the
 * dictionary; and where each verse sits.
 */
export function readBooks(dictionary: ParseAndLexicon | null = readDictionary()): {
  books: Book[];
  refs: [string, string][][];
} {
  const texts: VerseTexts = read(TEXTS_FILE);
  const books: Book[] = [];
  const refs: [string, string][][] = [];
  for (const [name, chapters] of Object.entries(texts)) {
    const verses: string[][] = [];
    const where: [string, string][] = [];
    for (const chapter of Object.keys(chapters).sort(byNumber)) {
      for (const verse of Object.keys(chapters[chapter]).sort(byNumber)) {
        const key = verseId(name, Number(chapter), Number(verse));
        verses.push(dictionaryWords(dictionary, key, chapters[chapter][verse].he));
        where.push([chapter, verse]);
      }
    }
    books.push({ name, verses });
    refs.push(where);
  }
  return { books, refs };
}

/** The echoes file for these books: each verse's echoes in later verses. */
export function buildEchoesFile(echoes: [other: number, words: number][][]): EchoesFile {
  const file: EchoesFile = {};
  echoes.forEach((others, v) => {
    const later = others.filter(([other]) => other > v).flat();
    if (later.length > 0) file[v] = later;
  });
  return file;
}

if (import.meta.main) {
  const { books } = readBooks();
  const everyEcho = buildEchoesFile(echoesAnywhere(books));
  const out = join(DATA, ECHOES_FILE);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(everyEcho) + '\n');
  console.log(`Wrote ${out}`);
}
