// The print picture of every echo: each pair of verses sharing a run of at least 5 words is drawn
// all the way from one to the other as a faint curve, once from each end, coloured by the wheel
// at the verse it lands on, under the wall print's book and section titles. Writes an SVG (for
// Figma, which has both faces) and a PNG of it to scripts/print/out/.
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
import { computeLayout } from '@torahmap/tanakh/layout.ts';
import { initBookData, readingOrder } from '@torahmap/tanakh/books.ts';
import { ECHOES_FILE, echoesAt, type EchoesFile } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { HEBREW, LATIN, openPage } from '../fonts.ts';
import { loadStructure, titles } from '../views.ts';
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
const INK = '#b8b8b8';
const INK_SOFT = '#7a7a7a';
const SAMPLES = 24;
// In map units, where a verse's square is 6 across. The type is the wall print's, 15 and 13 to
// a book title, 25.3 to a section name, in proportion.
const BOOK_SIZE = 30;
const SECTION_SIZE = 50;
const LATIN_RATIO = 13 / 15;
const BOOK_GAP = 14;
const SECTION_GAP = 16;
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
const nearness = (y: number, z: number) =>
  viewer / (viewer - (y - mapHeight / 2) * Math.sin(tilt) - z * Math.cos(tilt));
const project = (x: number, y: number, z: number): [number, number] => {
  const f = nearness(y, z);
  return [(x - mapWidth / 2) * f, ((y - mapHeight / 2) * Math.cos(tilt) - z * Math.sin(tilt)) * f];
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

const { books, sections } = titles(items, structure.books);
// Each label stands upright at its projected anchor, sized by how near that point is.
const labels = [
  ...books.map((b) => ({
    at: project(b.maxX, b.minY - BOOK_GAP, 0),
    scale: nearness(b.minY - BOOK_GAP, 0),
    he: b.he,
    en: b.en,
    size: BOOK_SIZE,
    room: b.maxX - b.minX,
    soft: false,
    rotate: false,
  })),
  ...sections.map((s) => ({
    at: project(s.maxX + SECTION_GAP, s.minY - SECTION_GAP, 0),
    scale: nearness(s.minY - SECTION_GAP, 0),
    he: s.he,
    en: s.en,
    size: SECTION_SIZE,
    room: Infinity,
    soft: true,
    rotate: true,
  })),
];

const page = await openPage();
const drawn = await page.evaluate(
  ({ squares, curves, labels, width, style }) => {
    const pad = 20;
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    const grow = ([x, y]: number[], margin: number) => {
      [x0, x1] = [Math.min(x0, x - margin), Math.max(x1, x + margin)];
      [y0, y1] = [Math.min(y0, y - margin), Math.max(y1, y + margin)];
    };
    for (const points of [...squares.map((s) => s.corners), ...curves.map((c) => c.points)]) {
      for (const p of points) grow(p, pad);
    }
    for (const l of labels) grow(l.at, pad + 2 * l.size * l.scale);
    const k = width / (x1 - x0);
    const height = Math.round((y1 - y0) * k);
    const xy = ([x, y]: number[]) => `${((x - x0) * k).toFixed(1)},${((y - y0) * k).toFixed(1)}`;
    const ctx = document.createElement('canvas').getContext('2d')!;
    const measure = (text: string, family: string, size: number) => {
      ctx.font = `700 ${size}px "${family}"`;
      return ctx.measureText(text).width;
    };

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      `<rect width="${width}" height="${height}" fill="${style.ground}"/>`,
      '<g class="verses">',
      ...squares.map(
        (s) =>
          `<polygon points="${s.corners.map(xy).join(' ')}" fill="${s.lit ? style.lit : style.unlit}"/>`,
      ),
      '</g>',
      `<g class="echoes" fill="none" stroke-width="${((style.stroke * width) / 2400).toFixed(2)}" stroke-opacity="${style.opacity}" stroke-linecap="round" stroke-linejoin="round">`,
      ...curves.map(
        (c) => `<polyline points="${c.points.map(xy).join(' ')}" stroke="rgb(${c.color})"/>`,
      ),
      '</g>',
      '<g class="labels" font-weight="700">',
    ];
    for (const l of labels) {
      const scale = l.scale * k;
      const he = l.size * scale;
      const en = he * style.latinRatio;
      const gap = he / 3;
      const room = l.room * scale;
      const both = measure(l.he, style.hebrew, he) + gap + measure(l.en, style.latin, en);
      const [x, y] = xy(l.at).split(',');
      const place = l.rotate
        ? `transform="translate(${x},${y}) rotate(90)"`
        : `x="${x}" y="${y}" text-anchor="end"`;
      // Right-to-left isolate marks keep the Hebrew's punctuation with it beside the English.
      const tspans = [
        `<tspan font-family="${style.hebrew}" font-size="${he.toFixed(1)}">⁧${l.he}⁩</tspan>`,
        ...(both <= room
          ? [
              `<tspan font-family="${style.latin}" font-size="${en.toFixed(1)}" dx="${gap.toFixed(1)}">${l.en}</tspan>`,
            ]
          : []),
      ];
      parts.push(
        `<text ${place} fill="${l.soft ? style.inkSoft : style.ink}">${tspans.join('')}</text>`,
      );
    }
    parts.push('</g>', '</svg>');
    const svg = parts.join('\n');
    document.body.innerHTML = svg;
    return { svg, height };
  },
  {
    squares,
    curves,
    labels,
    width,
    style: {
      ground: GROUND,
      lit: LIT,
      unlit: UNLIT,
      stroke: STROKE,
      opacity: OPACITY,
      ink: INK,
      inkSoft: INK_SOFT,
      hebrew: HEBREW,
      latin: LATIN,
      latinRatio: LATIN_RATIO,
    },
  },
);

mkdirSync(OUT, { recursive: true });
const out = `${OUT}/echoes-tilt-${values.tilt}-rise-${rise}-lean-${lean}-${width}`;
writeFileSync(`${out}.svg`, `<?xml version="1.0" encoding="UTF-8"?>\n${drawn.svg}\n`);
await page.setViewportSize({ width, height: drawn.height });
await page.screenshot({ path: `${out}.png` });
await page.context().browser()?.close();
console.log(`${out}.svg\n${out}.png`);
