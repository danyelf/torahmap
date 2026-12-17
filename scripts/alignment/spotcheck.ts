/**
 * Checks a finished run on passages the pilot did not use: a judge reads every Hebrew word's
 * content words against the Hebrew, and the report says how many are wrong, by kind of text.
 *
 *     node scripts/alignment/spotcheck.ts <model> [judge]
 *
 * The sample is drawn from a fixed seed into spotcheck-passages.json, and the judge's verdicts are
 * kept in spotcheck-judged.json, so a rerun asks only for passages not judged yet. The judge is not
 * told which model made the alignment. It writes spotcheck-report.md.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  allPassages,
  claude,
  englishWords,
  hebrewWords,
  numbered,
  placeOf,
  replyFile,
  type Reply,
} from './align.ts';
import { contentOf } from './contentWords.ts';

const HERE = import.meta.dirname;
const PASSAGES_FILE = join(HERE, 'spotcheck-passages.json');
const JUDGED_FILE = join(HERE, 'spotcheck-judged.json');
const REPORT_FILE = join(HERE, 'spotcheck-report.md');
const SEED = 1;
const AT_ONCE = 6;
const ATTEMPTS = 3;

const GENRES = ['narrative', 'law', 'poetry', 'prophecy', 'Aramaic'] as const;
type Genre = (typeof GENRES)[number];
/** Passages of four verses to draw, of a kind and perhaps a book; weighted to poetry and Aramaic. */
const DRAWN: [Genre, number, string?][] = [
  ['narrative', 4],
  ['law', 4],
  ['poetry', 7],
  ['prophecy', 4],
  ['Aramaic', 4, 'Daniel'],
  ['Aramaic', 2, 'Ezra'],
];

const LAW = ['Leviticus', 'Deuteronomy'];
const POETRY = ['Psalms', 'Proverbs', 'Job', 'Song of Songs', 'Lamentations', 'Ecclesiastes'];
const PROPHECY = [
  ...['Isaiah', 'Jeremiah', 'Ezekiel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah'],
  ...['Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Daniel'],
];
// Daniel 2:4 turns to Aramaic halfway through; the verses after it are wholly Aramaic.
const ARAMAIC: [string, number, number, number, number][] = [
  ['Daniel', 2, 5, 7, 28],
  ['Ezra', 4, 8, 6, 18],
  ['Ezra', 7, 12, 7, 26],
];

export function genreOf(key: string): Genre {
  const { book, chapter, verse } = placeOf(key);
  const at = Number(chapter) * 1000 + Number(verse);
  if (
    ARAMAIC.some(
      ([b, c1, v1, c2, v2]) => b === book && at >= c1 * 1000 + v1 && at <= c2 * 1000 + v2,
    )
  )
    return 'Aramaic';
  if (LAW.includes(book)) return 'law';
  if (POETRY.includes(book)) return 'poetry';
  if (PROPHECY.includes(book)) return 'prophecy';
  return 'narrative';
}

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sample(): string[][] {
  const pilot = new Set(
    (JSON.parse(readFileSync(join(HERE, 'pilot-passages.json'), 'utf8')) as string[][]).flat(),
  );
  const next = random(SEED);
  const whole = allPassages().filter(
    (keys) =>
      keys.length === 4 &&
      keys.every((key) => !pilot.has(key) && genreOf(key) === genreOf(keys[0])),
  );
  return DRAWN.flatMap(([genre, count, book]) => {
    const pool = whole.filter(
      (keys) => genreOf(keys[0]) === genre && (!book || placeOf(keys[0]).book === book),
    );
    return Array.from({ length: count }, () => pool.splice(Math.floor(next() * pool.length), 1)[0]);
  });
}

const SYSTEM = `You check a word alignment of the Hebrew Bible with its JPS English translation. For each verse you get the Hebrew split into printed words and the English split into words, each numbered from 0, and a proposed alignment: for each Hebrew word, the English words said to translate it.

- Judge content words only. Ignore where articles, prepositions, conjunctions, pronouns and auxiliaries were put.
- A Hebrew word is wrong when it is given an English content word that translates another Hebrew word, or lacks an English content word that translates it.
- The translation is often free. Where more than one pairing is defensible, accept the proposed one.
- Read every Hebrew word of every verse against the Hebrew.

Reply with one JSON object and nothing else, listing only the Hebrew words that are wrong, each with the numbers of all the English words that should be paired with it and a short reason: {"v1": {"3": {"english": [5, 6], "why": "..."}}, "v2": {}, ...}. Give {} for a verse with nothing wrong.`;

interface Verdict {
  english: number[];
  why: string;
}
/** By verse, by Hebrew word number: the judge's correction. A verse judged right is {}. */
type Judged = Record<string, Record<string, Verdict>>;

function question(keys: string[], reply: Reply): string {
  return keys
    .map((key, v) => {
      const english = englishWords(key);
      const pairs = hebrewWords(key).map(
        (hebrew, i) =>
          `  ${i}:${hebrew} → ${reply.pairings[key][i].map((w) => `${w}:${english[w]}`).join(' ') || '-'}`,
      );
      return [
        `v${v + 1} (${key})`,
        `Hebrew: ${numbered(hebrewWords(key))}`,
        `English: ${numbered(english)}`,
        'Proposed:',
        ...pairs,
      ].join('\n');
    })
    .join('\n\n');
}

function readVerdicts(text: string, keys: string[]): Judged {
  const said = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Judged;
  return Object.fromEntries(
    keys.map((key, v) => {
      const verdicts = said[`v${v + 1}`];
      const words = englishWords(key).length;
      if (!verdicts) throw new Error(`${key}: no verdict`);
      for (const { english } of Object.values(verdicts))
        if (!english?.every((w) => Number.isInteger(w) && w >= 0 && w < words))
          throw new Error(`${key}: a verdict names no usable English words`);
      return [key, verdicts];
    }),
  );
}

let cost = 0;

async function judge(judged: Judged, judgeModel: string, keys: string[], reply: Reply) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const { result, total_cost_usd } = await claude(judgeModel, question(keys, reply), SYSTEM);
      cost += total_cost_usd;
      Object.assign(judged, readVerdicts(result, keys));
      writeFileSync(JUDGED_FILE, JSON.stringify(judged, null, 2));
      return;
    } catch (e) {
      console.log(`${keys[0]}, attempt ${attempt}: ${(e as Error).message}`);
    }
  }
  process.exitCode = 1;
}

function report(model: string, judgeModel: string, passages: string[][], judged: Judged): string {
  const words: Record<Genre, number> = Object.fromEntries(GENRES.map((g) => [g, 0])) as never;
  const errors: Record<Genre, string[]> = Object.fromEntries(GENRES.map((g) => [g, []])) as never;
  let verses = 0;
  for (const keys of passages) {
    const reply = JSON.parse(readFileSync(replyFile(model, keys), 'utf8')) as Reply;
    for (const key of keys) {
      verses++;
      const genre = genreOf(key);
      const english = englishWords(key);
      const show = (ws: number[]) => ws.map((w) => english[w]).join(' ') || '–';
      hebrewWords(key).forEach((hebrew, i) => {
        words[genre]++;
        const verdict = judged[key][i];
        const given = reply.pairings[key][i];
        if (verdict && contentOf(english, verdict.english) !== contentOf(english, given))
          errors[genre].push(
            `| ${key} | ${hebrew} | ${show(given)} | ${show(verdict.english)} | ${verdict.why} |`,
          );
      });
    }
  }
  const share = (n: number, of: number) => `${n} of ${of} (${((100 * n) / of).toFixed(1)}%)`;
  const all = GENRES.reduce((n, g) => n + words[g], 0);
  const wrong = GENRES.reduce((n, g) => n + errors[g].length, 0);
  return [
    '# Spot-check of the full alignment run',
    '',
    `Generated by \`node scripts/alignment/spotcheck.ts ${model} ${judgeModel}\`. ${verses} verses`,
    `in ${passages.length} passages of four, drawn at random (seed ${SEED}) from passages the pilot`,
    `did not use, weighted toward poetry and Aramaic. ${judgeModel} read every Hebrew word's content`,
    'words against the Hebrew, without being told which model aligned them. A word counts as wrong',
    "when the judge's content words differ from the alignment's.",
    '',
    `**Wrong or missing: ${share(wrong, all)} Hebrew words.**`,
    '',
    '| Kind | Wrong or missing |',
    '| --- | --- |',
    ...GENRES.map((g) => `| ${g} | ${share(errors[g].length, words[g])} |`),
    '',
    '## Every error',
    '',
    '| Verse | Hebrew | Aligned to | Judge | Why |',
    '| --- | --- | --- | --- | --- |',
    ...GENRES.flatMap((g) => errors[g]),
    '',
  ].join('\n');
}

if (import.meta.main) {
  const [model, judgeModel = 'opus@high'] = process.argv.slice(2);
  if (!existsSync(PASSAGES_FILE)) writeFileSync(PASSAGES_FILE, JSON.stringify(sample(), null, 2));
  const passages = JSON.parse(readFileSync(PASSAGES_FILE, 'utf8')) as string[][];
  const judged: Judged = existsSync(JUDGED_FILE)
    ? JSON.parse(readFileSync(JUDGED_FILE, 'utf8'))
    : {};
  const waiting = passages.filter((keys) => keys.some((key) => !judged[key]));
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let keys = waiting.shift(); keys; keys = waiting.shift()) {
        const reply = JSON.parse(readFileSync(replyFile(model, keys), 'utf8')) as Reply;
        await judge(judged, judgeModel, keys, reply);
      }
    }),
  );
  if (cost) console.log(`judge's list price: $${cost.toFixed(2)}`);
  if (passages.every((keys) => keys.every((key) => judged[key]))) {
    writeFileSync(REPORT_FILE, report(model, judgeModel, passages, judged));
    console.log(readFileSync(REPORT_FILE, 'utf8').split('\n').slice(0, 20).join('\n'));
  }
}
