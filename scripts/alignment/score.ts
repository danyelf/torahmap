/**
 * Scores models on the pilot passages against a hand-judged reference.
 *
 *     node scripts/alignment/score.ts <passages.json> <judged.json> <model>...
 *
 * Where every model marks the same content words they are taken as right. Where they differ, `judged.json` says which answer is right, by
 * verse and Hebrew word number; the cases not judged yet are printed without saying whose answer
 * is whose.
 */

import { readFileSync } from 'node:fs';
import { englishWords, hebrewWords, replyFile, type Reply } from './align.ts';
import { contentOf } from './contentWords.ts';

const [passagesFile, judgedFile, ...models] = process.argv.slice(2);
const passages = JSON.parse(readFileSync(passagesFile, 'utf8')) as string[][];
/** The right English word numbers, or several sets when more than one is right. */
const judged = JSON.parse(readFileSync(judgedFile, 'utf8')) as Record<
  string,
  Record<string, number[][]>
>;

const replies = models.map((model) =>
  passages.map((keys) => JSON.parse(readFileSync(replyFile(model, keys), 'utf8')) as Reply),
);

let words = 0;
let open = 0;
const wrong: string[][] = models.map(() => []);

passages.forEach((keys, p) => {
  for (const key of keys) {
    const english = englishWords(key);
    const content = (ws: number[]) => contentOf(english, ws);
    const cases: string[] = [];
    hebrewWords(key).forEach((hebrew, i) => {
      words++;
      const said = replies.map((r) => content(r[p].pairings[key][i]));
      const answers = [...new Set(said)].sort();
      if (answers.length === 1) return;
      const right = judged[key]?.[i]?.map(content);
      if (!right) {
        open++;
        cases.push(`  ${i} ${hebrew}  ${answers.map((a) => `[${a}]`).join(' ')}`);
        return;
      }
      said.forEach((s, m) => {
        if (!right.includes(s)) wrong[m].push(`${key} ${i} ${hebrew} [${s}]`);
      });
    });
    if (cases.length) {
      console.log(`${key}  ${english.map((w, i) => `${i}:${w}`).join(' ')}`);
      console.log(
        `  ${hebrewWords(key)
          .map((w, i) => `${i}:${w}`)
          .join(' ')}`,
      );
      console.log(cases.join('\n'));
    }
  }
});

console.log(`\n${words} Hebrew words, ${open} cases still to judge`);
models.forEach((model, m) =>
  console.log(
    `${model}: ${wrong[m].length} wrong (${((100 * wrong[m].length) / words).toFixed(1)}%)`,
  ),
);
if (process.env.SHOW) wrong.forEach((w, m) => console.log(`\n${models[m]}\n${w.join('\n')}`));
