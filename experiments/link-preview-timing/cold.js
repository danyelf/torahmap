// node cold.js [runs] : CPU ms of the first drawing in a new process, for each case, on this machine.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { paintArcs, paintSearch, palette, png, practice, shardOf } from './draw.js';
const setup = JSON.parse(readFileSync('cases.json', 'utf8'));
const cpu = () => {
  const u = process.cpuUsage();
  return (u.user + u.system) / 1000;
};
if (process.argv[2] === 'one') {
  const [, , , name, lines, times] = process.argv;
  const c = setup.cases[name];
  const text = (f) => readFileSync(`files/${f}`, 'utf8');
  const pal = palette(setup.termColors, setup.stepColors);
  practice(+times, +lines ? 12 : 0, pal);
  const words = c.arcs
    ? []
    : c.words
      ? c.words.map((w) => [w])
      : c.spellings.map((s) => JSON.parse(text(`forms${shardOf(s)}.json`))[s]);
  const files = c.arcs
    ? text(c.arcs)
    : words.map((t) => t.map((w) => [w, text(`verses${shardOf(String(w))}.json`)]));
  const base = readFileSync('files/base.bin');
  const b = readFileSync('files/pos.bin');
  const pos = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const t = [cpu()];
  const found = c.arcs ? JSON.parse(files) : files.map((l) => l.map(([w, f]) => JSON.parse(f)[w]));
  const px = new Uint8Array(base);
  t.push(cpu());
  if (c.arcs) paintArcs(px, pos, found, { cap: c.cap, segments: +lines ? 12 : 0 });
  else paintSearch(px, pos, found);
  t.push(cpu());
  png(px, pal);
  t.push(cpu());
  console.log(JSON.stringify([t[1] - t[0], t[2] - t[1], t[3] - t[2], t[3] - t[0]]));
} else {
  const runs = +process.argv[2] || 15;
  for (const [name, c] of Object.entries(setup.cases))
    for (const lines of c.arcs ? [0, 1] : [0])
      for (const times of [0, 1, 5]) {
        const all = Array.from({ length: runs }, () =>
          JSON.parse(
            execFileSync(process.execPath, ['cold.js', 'one', name, lines, times], {
              encoding: 'utf8',
            }),
          ),
        );
        const mid = [0, 1, 2, 3].map((k) =>
          all
            .map((r) => r[k])
            .sort((a, b) => a - b)
            [runs >> 1].toFixed(1),
        );
        console.log(
          `${name}${lines ? ' lines' : ''}`.padEnd(20),
          `practice ${times}`,
          `read ${mid[0]} paint ${mid[1]} png ${mid[2]} | total ${mid[3]} max ${Math.max(...all.map((r) => r[3])).toFixed(1)}`,
        );
      }
}
