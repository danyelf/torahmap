// Colors a prepared picture in and writes it as a PNG. Shared by the Worker and local.js.
import { crc32, deflateSync } from 'node:zlib';

/** 1 for 1200x630; 0.5 for half that, with dots of 3 pixels in place of 5. Run prepare.ts after a change. */
export const SCALE = 1;
export const W = 1200 * SCALE;
export const H = 630 * SCALE;
const S = W + 1;
const BG = 20;

export const shardOf = (key) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % 256;
};

/** Palette: 0-100 grays, 120+t a term's core, 130+t its edge, 160+16s+a a step's color at strength a, 250 the pinned verse. */
export function palette(termColors, stepColors) {
  const pal = new Uint8Array(768);
  for (let i = 0; i <= 100; i++) pal.fill(i ? Math.round(i * 2.55) : BG, i * 3, i * 3 + 3);
  termColors.forEach((c, t) => {
    for (let k = 0; k < 3; k++) {
      pal[(120 + t) * 3 + k] = c[k] * 255;
      pal[(130 + t) * 3 + k] = c[k] * 255 * 0.45 + BG * 0.55;
    }
  });
  stepColors.forEach((c, s) => {
    for (let k = 0; k < 3; k++)
      for (let a = 0; a < 16; a++)
        pal[(160 + s * 16 + a) * 3 + k] = BG + ((c[k] * 255 - BG) * (a + 1)) / 16;
  });
  pal.fill(217, 750, 753);
  return pal;
}

/** Lists are differences between positions. A verse found by several terms is split between them. */
export function paintSearch(px, pos, terms) {
  const hits = new Uint8Array(pos.length / 2);
  for (let t = 0; t < terms.length; t++)
    for (const list of terms[t]) {
      let p = 0;
      for (let i = 0; i < list.length; i++) hits[(p += list[i])] |= 1 << t;
    }
  const cols = new Uint8Array(5);
  for (let v = 0; v < hits.length; v++) {
    const m = hits[v];
    if (!m) continue;
    let n = 0;
    for (let t = 0; t < 8; t++) if ((m >> t) & 1) cols[n++] = t;
    const x = pos[2 * v];
    const y = pos[2 * v + 1];
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
    const at = y * S + 1 + x;
    if (SCALE < 1) {
      for (let dx = -1; dx <= 1; dx++) {
        const color = 120 + cols[(((dx + 1) * n) / 3) | 0];
        for (let dy = -1; dy <= 1; dy++) px[at + dy * S + dx] = color;
      }
      continue;
    }
    for (let dx = -2; dx <= 2; dx++) {
      const t = cols[(((dx + 2) * n) / 5) | 0];
      const tall = dx === -2 || dx === 2 ? 1 : 2;
      const inner = dx > -2 && dx < 2;
      for (let dy = -tall; dy <= tall; dy++) {
        const i = at + dy * S + dx;
        if (inner && dy > -2 && dy < 2) px[i] = 120 + t;
        else if (px[i] < 120 || px[i] >= 130) px[i] = 130 + t;
      }
    }
  }
}

function put(px, i, step, a) {
  const n = Math.min(15, Math.round(a * 16) - 1);
  if (n < 0) return;
  const v = px[i];
  if (v >= 160 && ((v - 160) & 15) >= n) return;
  px[i] = 160 + step * 16 + n;
}

const BOW = 0.4;

/** One point for each pixel of an arc, each with its own thickness. */
function smoothArc(px, x0, y0, x1, y1, s, op) {
  const dx = x1 - x0,
    dy = y1 - y0,
    d = Math.hypot(dx, dy);
  if (!d) return;
  const bow = (x0 < x1 || (x0 === x1 && y0 < y1) ? 1 : -1) * BOW;
  const n = Math.ceil(d * 1.1),
    flare = Math.min(d / 4, 40),
    steep = Math.abs(dy) > Math.abs(dx);
  for (let k = 0; k <= n; k++) {
    const t = k / n,
      o = bow * t * (1 - t);
    const x = x0 + dx * t + dy * o,
      y = y0 + dy * t - dx * o,
      z = t * d;
    const hw = z < flare ? 1.4 - (1.1 * z) / flare : 0.3,
      rad = z < flare ? 2 : 1;
    const along = Math.round(steep ? y : x),
      across = steep ? x : y,
      c = Math.round(across);
    if (along < 0 || along >= (steep ? H : W)) continue;
    for (let q = c - rad; q <= c + rad; q++) {
      const v = Math.min(1, 2 * hw, hw + 0.5 - Math.abs(q - across));
      if (v > 0 && q >= 0 && q < (steep ? W : H))
        put(px, steep ? along * S + 1 + q : q * S + 1 + along, s, v * op);
    }
  }
}

/** The arc as `segments` straight lines, stepped in whole pixels, two wide over the first line. */
function lineArc(px, x0, y0, x1, y1, s, op, segments) {
  const dx = x1 - x0,
    dy = y1 - y0;
  if (!dx && !dy) return;
  const bow = (x0 < x1 || (x0 === x1 && y0 < y1) ? 1 : -1) * BOW;
  const strong = 160 + s * 16 + ((op * 15) | 0);
  const faint = 160 + s * 16 + ((op * 9) | 0);
  let ax = x0,
    ay = y0;
  for (let k = 1; k <= segments; k++) {
    const t = k / segments,
      o = bow * t * (1 - t);
    const bx = x0 + dx * t + dy * o,
      by = y0 + dy * t - dx * o;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    const ix = (bx - ax) / n,
      iy = (by - ay) / n;
    const beside = Math.abs(iy) > Math.abs(ix) ? 1 : S;
    const color = k === 1 ? strong : faint;
    for (let j = 0; j < n; j++) {
      const x = (ax + ix * j + 0.5) | 0,
        y = (ay + iy * j + 0.5) | 0;
      if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
      const i = y * S + 1 + x;
      if (px[i] < 160 || ((px[i] - 160) & 15) < ((color - 160) & 15)) px[i] = color;
      if (k === 1) px[i + beside] = color;
    }
    ax = bx;
    ay = by;
  }
}

export function paintArcs(px, pos, { f, run }, { cap = Infinity, segments = 0 }) {
  const own = run.filter((r) => r[0] === f || r[1] === f);
  const rest = run.filter((r) => r[0] !== f && r[1] !== f).slice(0, Math.max(0, cap - own.length));
  const arc = (r, op) => {
    const [a, b] = r[1] === f ? [r[1], r[0]] : r;
    const ends = [pos[2 * a], pos[2 * a + 1], pos[2 * b], pos[2 * b + 1]];
    if (segments) lineArc(px, ...ends, r[2], op, segments);
    else smoothArc(px, ...ends, r[2], op);
  };
  for (const r of rest) arc(r, 0.55);
  for (const r of own.slice(0, cap)) arc(r, 1);
  const x = pos[2 * f],
    y = pos[2 * f + 1];
  for (let j = -2; j <= 2; j++) px.fill(250, (y + j) * S + 1 + x - 2, (y + j) * S + 1 + x + 3);
}

export function png(px, pal) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'latin1');
    out.set(data, 8);
    out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head[8] = 8;
  head[9] = 3;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('PLTE', pal),
    chunk('IDAT', deflateSync(px, { level: 1 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Draws made-up pictures, so the engine has optimized the code before a request needs it. */
export function practice(times, segments, pal) {
  const N = 23206;
  const pos = new Int16Array(2 * N);
  for (let i = 0; i < N; i++) {
    pos[2 * i] = 10 + (i % 220) * 5.3;
    pos[2 * i + 1] = 10 + ((i / 220) | 0) * 5.7;
  }
  const terms = [2, 5, 9].map((gap) => [
    Array.from({ length: (N / gap) | 0 }, (_, i) => (i ? gap : 0)),
  ]);
  const run = Array.from({ length: 150 }, (_, i) => [
    i % 3 ? (i * 7919) % N : 9000,
    (i * 104729) % N,
    i % 4,
  ]);
  for (let i = 0; i < times; i++) {
    const a = new Uint8Array(S * H);
    paintSearch(a, pos, terms);
    png(a, pal);
    const b = new Uint8Array(S * H);
    paintArcs(b, pos, { f: 9000, run }, { segments });
  }
}
