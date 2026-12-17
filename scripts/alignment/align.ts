/**
 * Asks a model which English words of the RJPS each printed Hebrew word of a verse becomes.
 *
 * Goes through `claude -p`, so it spends the subscription and not an API key. Each reply is kept
 * under ~/data/torahmap/alignment/<model>/, and a rerun asks only for the passages still missing:
 *
 *     node scripts/alignment/align.ts <model> [passages.json]
 *
 * `<model>` can name an effort too (`sonnet@high`).
 * `passages.json` is a list of passages, each a list of verse keys ("Genesis 5:1"); without it,
 * the whole Tanakh.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { englishWords as englishWordsOf } from '@torahmap/tanakh/alignment.ts';
import { wordsRead } from '@torahmap/tanakh/search/dictionary.ts';
import { TEXTS_FILE, type VerseText, type VerseTexts } from '@torahmap/tanakh/verseTexts.ts';

const RAW = join(homedir(), 'data/torahmap/alignment');
const AT_ONCE = 16;
const VERSES_PER_PASSAGE = 4;
// A usage limit fails every call; a dropped connection only one.
const FAILED_CALLS_IN_A_ROW = 20;
const ATTEMPTS = 3;

const TEXTS = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../public/data', TEXTS_FILE), 'utf8'),
) as VerseTexts;

/** For each Hebrew word of a verse, the numbers of its English words. */
export type Pairing = number[][];

export interface Reply {
  pairings: Record<string, Pairing>;
  seconds: number;
  inputTokens: number;
  outputTokens: number;
  listPrice: number;
  attempts: number;
}

// Cantillation only: the vowels tell the model which word it is.
const CANTILLATION = /[֑-ֽ֯]/g;

export function placeOf(key: string): { book: string; chapter: string; verse: string } {
  const [, book, chapter, verse] = /^(.+) (\d+):(\d+)$/.exec(key)!;
  return { book, chapter, verse };
}

function verseText(key: string): VerseText {
  const { book, chapter, verse } = placeOf(key);
  return TEXTS[book][chapter][verse];
}

/** Every verse of the Tanakh, a few consecutive verses of one chapter to a passage. */
export function allPassages(): string[][] {
  return Object.entries(TEXTS).flatMap(([book, chapters]) =>
    Object.entries(chapters).flatMap(([chapter, verses]) => {
      const keys = Object.keys(verses).map((number) => `${book} ${chapter}:${number}`);
      return Array.from({ length: Math.ceil(keys.length / VERSES_PER_PASSAGE) }, (_, i) =>
        keys.slice(i * VERSES_PER_PASSAGE, (i + 1) * VERSES_PER_PASSAGE),
      );
    }),
  );
}

export function hebrewWords(key: string): string[] {
  return wordsRead(verseText(key).he).map(({ word }) => word.replace(CANTILLATION, ''));
}

export function englishWords(key: string): string[] {
  return englishWordsOf(verseText(key).en).map(({ word }) => word);
}

const SYSTEM = `You align the Hebrew Bible with its JPS English translation, word by word. The Hebrew is split into printed words and the English into words, each numbered from 0. For every Hebrew word, list the numbers of the English words that translate it.

- Include the English for its prefixes (and, the, in, to, from, like), for its suffixes (his, them, me), and for the subject pronoun or auxiliary a verb carries.
- The translation is often free. Pair by meaning, not by position: when a phrase is rendered as a whole, give each of its Hebrew words the English words that carry its part.
- When a Hebrew word occurs twice, give each occurrence its own English words.
- Use [] for a Hebrew word the English leaves untranslated, as אֶת usually is.

Reply with one JSON object and nothing else, with every verse and every Hebrew word number in it: {"v1": {"0": [1, 2], "1": [], ...}, "v2": {...}, ...}`;

export const numbered = (words: string[]) => words.map((w, i) => `${i}:${w}`).join(' ');

// A verse's own reference comes back shortened, each model its own way.
const label = (i: number) => `v${i + 1}`;

const question = (keys: string[]) =>
  keys
    .map(
      (key, i) =>
        `${label(i)} (${key})\nHebrew: ${numbered(hebrewWords(key))}\nEnglish: ${numbered(englishWords(key))}`,
    )
    .join('\n\n');

interface CliResult {
  result: string;
  is_error: boolean;
  duration_ms: number;
  total_cost_usd: number;
  usage: {
    input_tokens: number;
    cache_creation_input_tokens: number;
    cache_read_input_tokens: number;
    output_tokens: number;
  };
}

/** Runs outside the repository and without settings, so a call carries no project instructions. */
export function claude(model: string, text: string, system = SYSTEM): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const [name, effort] = model.split('@');
    const flags = ['--safe-mode', '--tools', '', '--no-session-persistence'];
    if (effort) flags.push('--effort', effort);
    const child = spawn(
      'claude',
      ['-p', '--model', name, ...flags, '--system-prompt', system, '--output-format', 'json'],
      { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] },
    );
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', () => {
      try {
        const result = JSON.parse(out) as CliResult;
        if (result.is_error) reject(new Error(result.result));
        else resolve(result);
      } catch {
        reject(new Error(`claude printed no result: ${(err || out).slice(0, 300)}`));
      }
    });
    child.stdin.end(text);
  });
}

/** The pairings in a reply; throws, saying what is wrong, when any verse of it can't be used. */
function readPairings(text: string, keys: string[]): Record<string, Pairing> {
  // Sonnet at times corrects itself in the open and answers twice: the last answer counts.
  const start = Math.max(0, ...[...text.matchAll(/\{\s*"v1"/g)].map((m) => m.index));
  const json = text.slice(start, text.lastIndexOf('}') + 1);
  const said = JSON.parse(json) as Record<string, Record<string, number[]>>;
  return Object.fromEntries(
    keys.map((key, v) => {
      const answer = said[label(v)] ?? {};
      const english = englishWords(key).length;
      const hebrew = hebrewWords(key);
      if (Object.keys(answer).length !== hebrew.length)
        throw new Error(`${key}: not one entry per Hebrew word`);
      return [
        key,
        hebrew.map((_, i) => {
          const words = answer[i];
          if (!words?.every((w) => Number.isInteger(w) && w >= 0 && w < english))
            throw new Error(`${key}: word ${i} has no usable entry`);
          return words;
        }),
      ];
    }),
  );
}

export const replyFile = (model: string, keys: string[]) =>
  join(RAW, model, `${keys[0].replace(/[ :]/g, '_')}.json`);

/** The reply of the first of `models` that has one for the passage: a later run overrides. */
export function replyOf(models: string[], keys: string[]): Reply | null {
  const model = models.find((m) => existsSync(replyFile(m, keys)));
  return model ? (JSON.parse(readFileSync(replyFile(model, keys), 'utf8')) as Reply) : null;
}

let failedCalls = 0;

async function align(model: string, keys: string[]): Promise<void> {
  const reply: Reply = {
    pairings: {},
    seconds: 0,
    inputTokens: 0,
    outputTokens: 0,
    listPrice: 0,
    attempts: 0,
  };
  while (reply.attempts < ATTEMPTS) {
    reply.attempts++;
    let text = '';
    try {
      const { result, usage, duration_ms, total_cost_usd } = await claude(model, question(keys));
      text = result;
      failedCalls = 0;
      reply.seconds += duration_ms / 1000;
      reply.inputTokens +=
        usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens;
      reply.outputTokens += usage.output_tokens;
      reply.listPrice += total_cost_usd;
      reply.pairings = readPairings(text, keys);
      writeFileSync(replyFile(model, keys), JSON.stringify(reply));
      return;
    } catch (e) {
      console.log(`${model} ${keys[0]}, attempt ${reply.attempts}: ${(e as Error).message}`);
      if (text) writeFileSync(`${replyFile(model, keys)}.bad${reply.attempts}`, text);
      else if (++failedCalls >= FAILED_CALLS_IN_A_ROW) {
        console.log('Every call is failing: stopping. Run again to go on from here.');
        process.exit(1);
      }
    }
  }
  process.exitCode = 1;
}

if (import.meta.main) {
  const [model, passagesFile] = process.argv.slice(2);
  const passages = passagesFile
    ? (JSON.parse(readFileSync(passagesFile, 'utf8')) as string[][])
    : allPassages();
  mkdirSync(join(RAW, model), { recursive: true });
  const waiting = passages.filter((keys) => !existsSync(replyFile(model, keys)));
  console.log(`${model}: ${waiting.length} of ${passages.length} passages to ask for`);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let keys = waiting.shift(); keys; keys = waiting.shift()) await align(model, keys);
    }),
  );
}
