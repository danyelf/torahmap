// The print picture of every echo: each pair of verses sharing a run of at least 5 words is drawn
// all the way from one to the other as a faint curve, once from each end, coloured by the wheel
// at the verse it lands on. Writes a PNG to scripts/print/out/.
//
//   node scripts/print/echoes/echoes.ts [--tilt 0] [--rise 0] [--lean 0.125] [--width 2400]
//
// --tilt  degrees the map leans away from the viewer, from straight down, seen in perspective
// --rise  how high each curve stands off the map, as a share of its span
// --lean  how far each curve bends to the left of its travel, as a share of its span, so the two
//         directions of a pair part into a thin lens
// --width the picture's width in pixels; the stroke scales with it
//
// The defaults draw the flat picture in the issue. The tilted ones were --tilt 15|30|50
// --rise 0.25 --lean 0.05.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { initBookData, readingOrder } from '@torahmap/tanakh/books.ts';
import { ECHOES_FILE, echoesAt, type EchoesFile } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { loadStructure } from '../views.ts';
import { wheelColors } from './wheel.ts';

const WORDS = 5;
const OUT = 'scripts/print/out';
// At 2400 px across.
const STROKE = 0.6;
const OPACITY = 0.12;
const GROUND = '#131313';
const SQUARE = 4.4;
const LIT = '#4a4a4a';
const UNLIT = '#2e2e2e';
const SAMPLES = 24;
// How far the viewer stands from the map's centre, in map heights.
const DISTANCE = 2.2;

const { values } = parseArgs({
  options: {
    tilt: { type: 'string', default: '0' },
    rise: { type: 'string', default: '0' },
    lean: { type: 'string', default: '0.125' },
    width: { type: 'string', default: '2400' },
  },
});
const tilt = (Number(values.tilt) * Math.PI) / 180;
const rise = Number(values.rise);
const lean = Number(values.lean);
const width = Number(values.width);

const structure = loadStructure();
initBookData(structure);
const items = computeLayout(structure);
const { places, positions } = readingOrder();
const echoes: EchoesFile = JSON.parse(readFileSync(`public/data/${ECHOES_FILE}`, 'utf8'));
const colors = wheelColors(items);
const centres = new Map(items.map((v) => [v.id, [v.x + v.size / 2, v.y + v.size / 2]]));
const mapWidth = Math.max(...items.map((v) => v.x + v.size));
const mapHeight = Math.max(...items.map((v) => v.y + v.size));

// The map's centre is the origin; x across, y down the page, z up off the map.
const viewer = DISTANCE * mapHeight;
const project = (x: number, y: number, z: number): [number, number] => {
  const X = x - mapWidth / 2;
  const Y = y - mapHeight / 2;
  const f = viewer / (viewer - Y * Math.sin(tilt) - z * Math.cos(tilt));
  return [X * f, (Y * Math.cos(tilt) - z * Math.sin(tilt)) * f];
};

const squares = items.map((v) => {
  const [x, y] = centres.get(v.id)!;
  const h = SQUARE / 2;
  const position = positions.get(v.id);
  return {
    lit: position !== undefined && echoesAt(echoes, position, WORDS).length > 0,
    corners: [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ].map(([dx, dy]) => project(x + dx, y + dy, 0)),
  };
});

const curves = items.flatMap((v) => {
  const position = positions.get(v.id);
  if (position === undefined) return [];
  const [ax, ay] = centres.get(v.id)!;
  return echoesAt(echoes, position, WORDS).map(([other]) => {
    const id = places[other].id;
    const [bx, by] = centres.get(id)!;
    const span = Math.hypot(bx - ax, by - ay);
    const points = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const s = i / SAMPLES;
      const bump = 4 * s * (1 - s);
      return project(
        ax + (bx - ax) * s - (by - ay) * lean * bump,
        ay + (by - ay) * s + (bx - ax) * lean * bump,
        rise * span * bump,
      );
    });
    return { color: colors.get(id)!.map((c) => Math.round(c * 255)), points };
  });
});

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
const png = await page.evaluate(
  ({ squares, curves, width, style }) => {
    const pad = 20;
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const points of [...squares.map((s) => s.corners), ...curves.map((c) => c.points)]) {
      for (const [x, y] of points) {
        [x0, x1] = [Math.min(x0, x - pad), Math.max(x1, x + pad)];
        [y0, y1] = [Math.min(y0, y - pad), Math.max(y1, y + pad)];
      }
    }
    const k = width / (x1 - x0);
    const canvas = document.querySelector('canvas')!;
    canvas.width = width;
    canvas.height = Math.round((y1 - y0) * k);
    const g = canvas.getContext('2d')!;
    const path = (points: number[][]) => {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, (x - x0) * k, (y - y0) * k));
    };
    g.fillStyle = style.ground;
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (const s of squares) {
      g.fillStyle = s.lit ? style.lit : style.unlit;
      path(s.corners);
      g.fill();
    }
    g.lineWidth = (style.stroke * width) / 2400;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const c of curves) {
      g.strokeStyle = `rgba(${c.color.join(',')},${style.opacity})`;
      path(c.points);
      g.stroke();
    }
    return canvas.toDataURL('image/png').split(',')[1];
  },
  {
    squares,
    curves,
    width,
    style: { ground: GROUND, lit: LIT, unlit: UNLIT, stroke: STROKE, opacity: OPACITY },
  },
);
await browser.close();

mkdirSync(OUT, { recursive: true });
const out = `${OUT}/echoes-tilt-${values.tilt}-rise-${rise}-lean-${lean}-${width}.png`;
writeFileSync(out, Buffer.from(png, 'base64'));
console.log(out);
