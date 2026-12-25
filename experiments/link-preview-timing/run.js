// node run.js [rounds] : CPU ms on Cloudflare of the first request an isolate gets, for each case.
// Each round deploys torahmap-preview-timing again, which starts it cold, and asks for one case.
// Delete it afterwards: pnpm dlx wrangler@4.177.0 delete --name torahmap-preview-timing
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const WRANGLER = ['dlx', 'wrangler@4.177.0'];
const rounds = +process.argv[2] || 1;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const { cases } = JSON.parse(readFileSync('cases.json', 'utf8'));
const asks = [
  'case=three&stop=fetch',
  ...Object.entries(cases).flatMap(([name, c]) => [
    `case=${name}`,
    ...(c.arcs ? [`case=${name}&lines`] : []),
  ]),
];
let round = 0;
const deploy = (practice) => {
  const out = execFileSync(
    'pnpm',
    [...WRANGLER, 'deploy', '--define', `PRACTICE:${practice}`, '--define', `ROUND:${++round}`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );
  return out.match(/https:\/\/\S+\.workers\.dev/)[0];
};
deploy(0);
const tail = spawn('pnpm', [...WRANGLER, 'tail', 'torahmap-preview-timing', '--format', 'json'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
let text = '';
tail.stdout.on('data', (d) => (text += d));
await sleep(8000);
for (let r = 0; r < rounds; r++)
  for (const practice of [0, 5])
    for (const ask of asks) {
      const url = deploy(practice);
      await sleep(3000);
      const start = performance.now();
      const answer = await fetch(`${url}/?${ask}&round=${round}`);
      await answer.arrayBuffer();
      console.log(
        `sent ${ask} practice ${practice}: ${answer.status}, n=${answer.headers.get('x-n')}, ${Math.round(performance.now() - start)} ms to arrive`,
      );
    }
await sleep(8000);
tail.kill();
// Events are pretty-printed JSON objects, one after another.
const events = text.split(/\n(?=\{)/).flatMap((t) => {
  try {
    return [JSON.parse(t)];
  } catch {
    return [];
  }
});
const found = {};
for (const e of events) {
  const log = e.logs
    ?.flatMap((l) => l.message)
    .find((m) => typeof m === 'string' && m.startsWith('{"n"'));
  if (!log) continue;
  const { n, practice, round: served } = JSON.parse(log);
  const q = new URL(e.event.request.url).searchParams;
  // A request the previous deployment answered is not the cold run that was asked for.
  if (n !== 1 || String(served) !== q.get('round')) continue;
  q.delete('round');
  (found[`${q} practice ${practice}`] ??= []).push(`${e.cpuTime} (${e.outcome})`);
}
console.log(found);
