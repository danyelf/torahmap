// Times drawing a link's picture. Each request names a case and where to stop. `drawn` counts the
// pictures this isolate drew before this one, so 0 is a cold run.
/* global PRACTICE, ROUND */
import { paintArcs, paintSearch, palette, png, practice, shardOf } from './draw.js';
import setup from './cases.json';

const SEGMENTS = 12;
const pal = palette(setup.termColors, setup.stepColors);
if (PRACTICE) practice(PRACTICE, SEGMENTS, pal);
let n = 0;
let drawn = 0;

export default {
  async fetch(request, env) {
    n++;
    const q = new URL(request.url).searchParams;
    const c = setup.cases[q.get('case')];
    if (!c) return new Response('no such case', { status: 404 });
    const stop = q.get('stop');
    const get = (name) => env.ASSETS.fetch(`https://files/${name}`);
    const json = async (name) => (await get(name)).json();
    const bytes = async (name) => (await get(name)).arrayBuffer();
    const listOf = async (word) => (await json(`verses${shardOf(String(word))}.json`))[word];
    const findings = c.arcs
      ? json(c.arcs)
      : c.words
        ? Promise.all(c.words.map(async (w) => [await listOf(w)]))
        : Promise.all(
            c.spellings.map(async (s) => {
              const words = (await json(`forms${shardOf(s)}.json`))[s] ?? [];
              return Promise.all(words.map(listOf));
            }),
          );
    const [base, posBytes, found] = await Promise.all([
      bytes('base.bin'),
      bytes('pos.bin'),
      findings,
    ]);
    console.log(JSON.stringify({ n, drawn, practice: PRACTICE, round: ROUND }));
    const headers = { 'x-n': String(n), 'x-practice': String(PRACTICE) };
    if (stop === 'fetch') return new Response('fetched', { headers });
    drawn++;
    const px = new Uint8Array(base);
    const pos = new Int16Array(posBytes);
    if (c.arcs) paintArcs(px, pos, found, { cap: c.cap, segments: q.has('lines') ? SEGMENTS : 0 });
    else paintSearch(px, pos, found);
    if (stop === 'paint') return new Response('painted', { headers });
    return new Response(png(px, pal), { headers: { ...headers, 'content-type': 'image/png' } });
  },
};
