// Counts what each phrase finds on each day, times it, and sizes the files the search could read.
// Run from the repo's root: node --import ./build/no-page.ts docs/plans/2026-12-27-search-other-days/measure.ts
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { hebrew } from '@torahmap/hebrew';
import { buildTextIndex } from '@torahmap/search';
import { itemsForTerm } from '../../../packages/search/src/textIndex.ts';
import { DAYS } from '../../../apps/liturgy/src/days.ts';
import { sentenceEntries } from '../../../apps/liturgy/src/search.ts';

const read = (path: string) => JSON.parse(readFileSync(`public/data/liturgy/${path}`, 'utf8'));
const HEBREW = hebrew();
const kb = (value: unknown) => {
  const text = Buffer.from(JSON.stringify(value));
  return `${Math.round(text.length / 1024)} KB, ${Math.round(gzipSync(text).length / 1024)} KB compressed`;
};

const days = DAYS.map(({ slug, name }) => {
  const data = { structure: read(`${slug}/structure.json`), texts: read(`${slug}/texts.json`) };
  return { slug, name, data, entries: [...sentenceEntries(data)] };
});

console.log('The five texts.json:', kb(days.map((d) => d.data.texts)));

// Each different sentence once, with the days that say it and how often.
const once = new Map<string, number[]>();
days.forEach(({ entries }, i) => {
  for (const { text } of entries) {
    const he = text[HEBREW.id];
    const counts = once.get(he) ?? DAYS.map(() => 0);
    counts[i]++;
    once.set(he, counts);
  }
});
const squares = days.reduce((n, d) => n + d.entries.length, 0);
console.log(`${squares} squares, ${once.size} different sentences`);
console.log('Each sentence once, with its count on each day:', kb([...once]));

const started = performance.now();
const indexes = days.map((d) => buildTextIndex(d.entries, [HEBREW]));
console.log(`Folding all five days: ${Math.round(performance.now() - started)} ms`);

const phrases = process.argv.slice(2);
const list = phrases.length
  ? phrases
  : [
      'אבינו מלכנו',
      'ונתנה תוקף',
      'מלך עוזר',
      'כל נדרי',
      'ויכולו',
      'זכרנו לחיים',
      'ברוך',
      'רפאנו',
      'ישמח משה',
      'שמע ישראל',
      'מי כמוך',
    ];
for (const phrase of list) {
  for (const mode of ['substring', 'word'] as const) {
    const from = performance.now();
    const counts = indexes.map((index) => itemsForTerm(index, phrase, HEBREW, mode).size);
    const took = performance.now() - from;
    console.log(
      phrase,
      mode,
      days.map((d, i) => `${d.name} ${counts[i]}`).join(' · '),
      `${took.toFixed(1)} ms`,
    );
  }
}
