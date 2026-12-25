// node run.js <round> <practice drawings> <first case> [cases,to,send] : one deploy of torahmap-preview-timing, then
// requests to it, whose events go to out/events-<round>.json. The first request is alone; the rest
// come in bursts, so that Cloudflare starts more isolates. node report.js reads the events.
// Afterwards: pnpm dlx wrangler@4.177.0 delete --name torahmap-preview-timing
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const WRANGLER = ['dlx', 'wrangler@4.177.0'];
const [, , round, practice, first, only] = process.argv;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const { cases } = JSON.parse(readFileSync('cases.json', 'utf8'));
const asks = only?.split(',') ?? [
  'three&stop=fetch',
  ...Object.entries(cases).flatMap(([name, c]) => (c.arcs ? [name, `${name}&lines`] : [name])),
];
const out = execFileSync(
  'pnpm',
  [...WRANGLER, 'deploy', '--define', `PRACTICE:${practice}`, '--define', `ROUND:${round}`],
  { encoding: 'utf8' },
);
const url = out.match(/https:\/\/\S+\.workers\.dev/)[0];
console.log(out.match(/.*Startup Time.*/)?.[0]);
const tail = spawn('pnpm', [...WRANGLER, 'tail', 'torahmap-preview-timing', '--format', 'json'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
let text = '';
tail.stdout.on('data', (d) => (text += d));
await sleep(8000);
const ask = async (what) => {
  const start = performance.now();
  const answer = await fetch(`${url}/?case=${what}`);
  await answer.arrayBuffer();
  return [answer.status, Math.round(performance.now() - start)];
};
console.log('first', first, await ask(first));
for (let burst = 0; burst < 3; burst++) {
  const answers = await Promise.all([...asks, ...asks].map(ask));
  console.log(
    'burst statuses',
    [...new Set(answers.map(([s]) => s))],
    'slowest',
    Math.max(...answers.map(([, ms]) => ms)),
    'ms',
  );
  await sleep(1500);
}
await sleep(6000);
tail.kill('SIGINT');
const events = text.split(/\n(?=\{)/).flatMap((t) => {
  try {
    const e = JSON.parse(t);
    const log = e.logs.flatMap((l) => l.message).find((m) => String(m).startsWith('{"n"'));
    return [
      {
        ask: new URL(e.event.request.url).search.slice(6),
        cpu: e.cpuTime,
        wall: e.wallTime,
        outcome: e.outcome,
        ...(log && JSON.parse(log)),
      },
    ];
  } catch {
    return [];
  }
});
mkdirSync('out', { recursive: true });
writeFileSync(`out/events-${round}.json`, JSON.stringify(events));
console.log(events.length, 'events', events.filter((e) => e.drawn === 0).length, 'cold', [
  ...new Set(events.map((e) => e.outcome)),
]);
process.exit(0);
