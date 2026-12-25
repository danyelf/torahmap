// node report.js : CPU ms on Cloudflare from out/events-*.json, cold (nothing drawn before) and warm.
import { readFileSync, readdirSync } from 'node:fs';
const events = readdirSync('out')
  .filter((f) => f.startsWith('events-'))
  .flatMap((f) => JSON.parse(readFileSync(`out/${f}`, 'utf8')));
const groups = {};
for (const e of events) {
  if (e.drawn === undefined) {
    console.log('no log:', e.ask, e.outcome, e.cpu);
    continue;
  }
  const kind = e.drawn === 0 ? 'cold' : e.drawn < 3 ? 'drawn 1-2' : 'warm';
  ((groups[`${e.ask} practice ${e.practice}`] ??= {})[kind] ??= []).push(e.cpu);
}
for (const key of Object.keys(groups).sort())
  console.log(
    key.padEnd(34),
    Object.entries(groups[key])
      .sort()
      .map(([k, v]) => `${k}: ${v.sort((a, b) => a - b).join(' ')}`)
      .join(' | '),
  );
console.log(
  'outcomes',
  Object.entries(Object.groupBy(events, (e) => e.outcome)).map(([k, v]) => `${k} ${v.length}`),
);
console.log('slowest wall ms', Math.max(...events.map((e) => e.wall)));
