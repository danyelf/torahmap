// The numbers in ../2026-12-22-siddur-verse-links.md: pnpm exec tsx <this file>
import { readFileSync } from 'node:fs';
import { normalizeHebrewForSearch, splitIntoWords } from '@torahmap/hebrew';
import { parseVerseId, verseId, verseRef } from '@torahmap/link/tanakh';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { echoesAt } from '@torahmap/tanakh/overlays/echoes/data.ts';

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const texts = read('all-texts.json');
const structure = read('tanakh-structure.json');
const echoes = read('overlays/echoes/echoes.json');
const stops = stopsOf(read('siddur/shabbat-morning.json'));

const position = new Map<string, number>();
for (const book of structure.books)
  book.chapters.forEach((n: number, c: number) => {
    for (let v = 1; v <= n; v++) position.set(verseId(book.name, c + 1, v), position.size);
  });

const wordsOf = (id: string) => {
  const { book, chapter, verse } = parseVerseId(id)!;
  const { he } = texts[book][chapter][verse];
  return splitIntoWords(he).map((w) => normalizeHebrewForSearch(he.slice(w.start, w.end)));
};
const firsts = [...new Set(stops.map((s) => s.place.verses[0]))];
const echoed = (id: string, words = 5) => echoesAt(echoes, position.get(id)!, words).length > 0;
console.log('stops', stops.length, 'distinct first verses', firsts.length);
console.log('first verses with echoes at 5 words', firsts.filter((id) => echoed(id)).length);
console.log('at 4 words', firsts.filter((id) => echoed(id, 4)).length);
console.log('stops with echoes at 5', stops.filter((s) => echoed(s.place.verses[0])).length);
const { quoted } = read('liturgy/verses.json');
const unquoted = firsts.filter((id) => !(verseRef(parseVerseId(id)!) in quoted));
console.log('first verses not in the Liturgy overlay', unquoted.length);
console.log('stops of several verses', stops.filter((s) => s.place.verses.length > 1).length);
console.log('stops with no marked words', stops.filter((s) => !s.place.marked.length).length);
let marked = 0;
let same = 0;
for (const { place } of stops) {
  const verse = new Set(place.verses.flatMap(wordsOf));
  for (const i of place.marked) {
    marked++;
    if (verse.has(normalizeHebrewForSearch(place.words[i]).replace(/[.:,;]/g, ''))) same++;
  }
}
console.log('marked words', marked, 'spelled as in the verse', same);
