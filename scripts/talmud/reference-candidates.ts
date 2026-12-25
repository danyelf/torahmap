#!/usr/bin/env tsx
/**
 * Report the shipped Talmud citations shown as a reference whose nearest ״…״ quote is, word for
 * word, in another verse of the book the reference names: the candidates for a corrections entry
 * that names the verse meant.
 *
 * Usage: pnpm exec tsx scripts/talmud/reference-candidates.ts
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { textWords } from '@torahmap/kit/text/words.ts';
import {
  STRUCTURE_FILE,
  TEXTS_FILE,
  getVerseText,
  type VerseTexts,
} from '@torahmap/tanakh/verseTexts.ts';
import { verseId } from '@torahmap/link/tanakh';
import {
  STRUCTURE_FILE as TALMUD_STRUCTURE_FILE,
  textsFile,
  type TalmudStructure,
  type TalmudTractateText,
} from '@torahmap/talmud/data.ts';
import { compared, type TanakhBook } from './citations.ts';
import { segmentName } from './corrections.ts';

const DATA_DIR = 'public/data';

const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const { tractates } = read<TalmudStructure>(join(DATA_DIR, TALMUD_STRUCTURE_FILE));
const { books } = read<{ books: TanakhBook[] }>(join(DATA_DIR, STRUCTURE_FILE));
const texts = read<VerseTexts>(join(DATA_DIR, TEXTS_FILE));

const wordsOf = (text: string) =>
  textWords(text)
    .map(({ word }) => compared(word))
    .filter((w) => w.length > 1 && w !== 'וגו');

const versesOf = new Map<string, { verse: string; words: string[] }[]>();
for (const book of books) {
  const verses: { verse: string; words: string[] }[] = [];
  book.chapters.forEach((count, ci) => {
    for (let v = 1; v <= count; v++) {
      const he = getVerseText(texts, book.name, ci + 1, v)?.he ?? '';
      verses.push({ verse: verseId(book.name, ci + 1, v), words: wordsOf(he) });
    }
  });
  versesOf.set(book.name.replaceAll(' ', '.'), verses);
}

const holds = (verse: readonly string[], quoted: readonly string[]) =>
  verse.some((_, i) => quoted.every((w, j) => verse[i + j] === w));

for (const tractate of tractates) {
  const t = read<TalmudTractateText>(join(DATA_DIR, textsFile(tractate.name)));
  for (const [amud, segments] of Object.entries(t.citations)) {
    for (const [segment, citations] of Object.entries(segments)) {
      const text = t.amudim[Number(amud)][Number(segment)];
      const quotes = [...text.matchAll(/״([^״]+)״/g)];
      for (const c of citations) {
        if (c.reference === undefined || c.start === undefined || !quotes.length) continue;
        const at = c.start;
        const distance = (q: RegExpExecArray) =>
          Math.min(Math.abs(q.index - at), Math.abs(q.index + q[0].length - at));
        const nearest = quotes.reduce((a, b) => (distance(b) < distance(a) ? b : a));
        const quoted = wordsOf(nearest[1]);
        if (!quoted.length) continue;
        const book = c.verse.replace(/\.\d+\.\d+$/, '');
        const verses = versesOf.get(book) ?? [];
        if (holds(verses.find((v) => v.verse === c.verse)?.words ?? [], quoted)) continue;
        const meant = verses.filter((v) => holds(v.words, quoted)).map((v) => v.verse);
        if (!meant.length || meant.length > 3) continue;
        console.log(
          `${segmentName(tractate, Number(amud), Number(segment))}\t${c.verse}\t${meant.join(' ')}\t${nearest[1]}`,
        );
      }
    }
  }
}
