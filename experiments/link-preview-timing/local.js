// node local.js : draws every case from files/ into out/, to look at.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { paintArcs, paintSearch, palette, png, shardOf } from './draw.js';
const { cases, termColors, stepColors } = JSON.parse(readFileSync('cases.json', 'utf8'));
const json = (f) => JSON.parse(readFileSync(`files/${f}`, 'utf8'));
const lists = (w) => json(`verses${shardOf(String(w))}.json`)[w];
const pal = palette(termColors, stepColors);
const b = readFileSync('files/pos.bin');
const pos = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
mkdirSync('out', { recursive: true });
for (const [name, c] of Object.entries(cases))
  for (const segments of c.arcs ? [0, 12] : [0]) {
    const px = new Uint8Array(readFileSync('files/base.bin'));
    if (c.arcs) paintArcs(px, pos, json(c.arcs), { cap: c.cap, segments });
    else
      paintSearch(
        px,
        pos,
        c.words
          ? c.words.map((w) => [lists(w)])
          : c.spellings.map((s) => json(`forms${shardOf(s)}.json`)[s].map(lists)),
      );
    const out = png(px, pal);
    writeFileSync(`out/${name}${segments ? '-lines' : ''}.png`, out);
    console.log(name, segments, Math.round(out.length / 1024), 'KB');
  }
