/**
 * Where models disagree on the same passages, and what each one spent:
 *
 *     node scripts/alignment/compare.ts <passages.json> <model>...
 */

import { readFileSync } from 'node:fs';
import { englishWords, hebrewWords, replyFile, type Reply } from './align.ts';

const [passagesFile, ...models] = process.argv.slice(2);
const passages = JSON.parse(readFileSync(passagesFile, 'utf8')) as string[][];

const replies = models.map((model) =>
  passages.map((keys) => JSON.parse(readFileSync(replyFile(model, keys), 'utf8')) as Reply),
);

let words = 0;
let agreed = 0;
passages.forEach((keys, p) => {
  for (const key of keys) {
    const english = englishWords(key);
    const lines = hebrewWords(key).flatMap((hebrew, i) => {
      const said = replies.map((r) => [...r[p].pairings[key][i]].sort((a, b) => a - b));
      words++;
      if (new Set(said.map(String)).size === 1) {
        agreed++;
        return [];
      }
      const shown = said.map(
        (ws, m) => `${models[m]}: ${ws.map((w) => english[w]).join(' ') || '-'}`,
      );
      return [`  ${i} ${hebrew}  ${shown.join(' | ')}`];
    });
    if (lines.length) console.log([`${key}  ${english.join(' ')}`, ...lines].join('\n'));
  }
});

console.log(`\n${agreed} of ${words} Hebrew words paired alike by ${models.join(', ')}`);
models.forEach((model, m) => {
  const total = (of: (r: Reply) => number) => replies[m].reduce((sum, r) => sum + of(r), 0);
  console.log(
    `${model}: ${total((r) => r.attempts)} calls, ${total((r) => r.seconds).toFixed(0)} s of calls, ` +
      `${total((r) => r.inputTokens)} tokens in, ${total((r) => r.outputTokens)} out, ` +
      `$${total((r) => r.listPrice).toFixed(3)} at list price`,
  );
});
