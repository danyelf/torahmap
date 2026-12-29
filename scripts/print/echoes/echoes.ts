// The print picture of every echo: each pair of verses sharing a run of at least 5 words is drawn
// all the way from one to the other as a faint curve, once from each end, coloured by the wheel
// at the verse it lands on, under the wall print's book and section titles. Writes an SVG (for
// Figma, which has both faces) and a PNG of it to scripts/print/out/.
//
//   node scripts/print/echoes/echoes.ts [--tilt 0] [--distance 2.2] [--rise 0] [--lean 0.125]
//                                       [--front writings] [--haze 0] [--width 2400]
//
// --tilt  degrees the map leans away from the viewer, from straight down, seen in perspective;
//         the titles lie on the map and lean with it
// --distance how far the viewer stands from the map's centre, in map heights; nearer is
//         stronger perspective
// --rise  how high each curve stands off the map, as a share of its span
// --lean  how far each curve bends to the left of its travel, as a share of its span, so the two
//         directions of a pair part into a thin lens
// --front which end of the Tanakh is nearest the viewer: writings (the map as it is), torah-turned
//         (the map turned round, so Genesis is at the near left), torah-mirrored (the rows in
//         reverse order, so the Torah is nearest and each row still reads from the right) or
//         right (seen from the map's right edge, where every row begins: the three sections lie
//         side by side, the Torah on the right, and each reads away from the viewer)
// --haze  how much of its brightness the map's far edge loses, from 0 to 1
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

const { values } = parseArgs({
  options: {
    tilt: { type: 'string', default: '0' },
    distance: { type: 'string', default: '2.2' },
    rise: { type: 'string', default: '0' },
    lean: { type: 'string', default: '0.125' },
    front: { type: 'string', default: 'writings' },
    haze: { type: 'string', default: '0' },
    width: { type: 'string', default: '2400' },
  },
});
const tilt = (Number(values.tilt) * Math.PI) / 180;
const rise = Number(values.rise);
const lean = Number(values.lean);
const width = Number(values.width);
const haze = Number(values.haze);
const FRONTS = ['writings', 'torah-turned', 'torah-mirrored', 'right'];
if (!FRONTS.includes(values.front)) {
  throw new Error(`--front must be one of ${FRONTS.join(', ')}, not ${values.front}`);
}

const structure = loadStructure();
initBookData(structure);
const layout = computeLayout(structure);
const { places, positions } = readingOrder();
const echoes: EchoesFile = JSON.parse(readFileSync(`public/data/${ECHOES_FILE}`, 'utf8'));
const colors = wheelColors(layout);
const width0 = Math.max(...layout.map((v) => v.x + v.size));
const height0 = Math.max(...layout.map((v) => v.y + v.size));
const right = values.front === 'right';
// Seen from the right, the map turns a quarter: its right edge comes nearest, its top to the
// viewer's right.
const [mapWidth, mapHeight] = right ? [height0, width0] : [width0, height0];
const items = layout.map((v) => ({
  ...v,
  x: right ? height0 - v.y - v.size : values.front === 'torah-turned' ? width0 - v.x - v.size : v.x,
  y: right ? v.x : values.front === 'writings' ? v.y : height0 - v.y - v.size,
}));
const centres = new Map(items.map((v) => [v.id, [v.x + v.size / 2, v.y + v.size / 2]]));

// The map's centre is the origin; x across, y down the page, z up off the map.
const viewer = Number(values.distance) * mapHeight;
const nearness = (y: number, z: number) =>
  viewer / (viewer - (y - mapHeight / 2) * Math.sin(tilt) - z * Math.cos(tilt));
const project = (x: number, y: number, z: number): [number, number] => {
  const f = nearness(y, z);
  return [(x - mapWidth / 2) * f, ((y - mapHeight / 2) * Math.cos(tilt) - z * Math.sin(tilt)) * f];
};
// How bright a point stays: 1 at the map's near edge, 1 - haze at its far edge, by nearness.
const nearest = nearness(mapHeight, 0);
const farthest = nearness(0, 0);
const brightness = (y: number, z: number) =>
  1 - haze * Math.min(1, Math.max(0, (nearest - nearness(y, z)) / (nearest - farthest || 1)));

const squares = items.map((v) => {
  const [x, y] = centres.get(v.id)!;
  const h = SQUARE / 2;
  const position = positions.get(v.id);
  return {
    lit: position !== undefined && echoesAt(echoes, position, WORDS).length > 0,
    brightness: brightness(y, 0),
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
    const middle = brightness((ay + by) / 2, rise * span);
    return { color: colors.get(id)!.map((c) => Math.round(c * 255)), points, brightness: middle };
  });
});

const { books, sections } = titles(items, structure.books);
// Each title lies on the map. Over a title's few verses the perspective is close enough to an
// affine map, so the text is drawn with the projection's local axes at its anchor: `along` is
// where one map unit in the text's direction lands, `down` one unit toward the text's foot.
const onMap = (x: number, y: number, [dx, dy]: number[]) => {
  const at = project(x, y, 0);
  const sub = ([px, py]: number[], [qx, qy]: number[]) => [px - qx, py - qy];
  return {
    at,
    brightness: brightness(y, 0),
    along: sub(project(x + dx, y + dy, 0), at),
    down: sub(project(x - dy, y + dx, 0), at),
  };
};
const labels = [
  ...books.map((b) => ({
    // Seen from the right, a book begins at its near end, so its title goes there.
    ...onMap(b.maxX, right ? b.maxY + BOOK_GAP + BOOK_SIZE : b.minY - BOOK_GAP, [1, 0]),
    he: b.he,
    en: b.en,
    size: BOOK_SIZE,
    room: b.maxX - b.minX,
    soft: false,
    anchor: 'end',
  })),
  ...sections.map((s) => ({
    // Seen from the right, each section's name lies across its near edge, where it begins.
    ...(right
      ? onMap(s.maxX, s.maxY + BOOK_GAP + BOOK_SIZE + SECTION_GAP + SECTION_SIZE, [1, 0])
      : onMap(s.maxX + SECTION_GAP, s.minY - SECTION_GAP, [0, 1])),
    he: s.he,
    en: s.en,
    size: SECTION_SIZE,
    room: right ? s.maxX - s.minX : Infinity,
    soft: true,
    anchor: right ? 'end' : 'start',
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
    for (const l of labels) grow(l.at, pad + 2 * l.size * Math.hypot(...l.along));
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
          `<polygon points="${s.corners.map(xy).join(' ')}" fill="${s.lit ? style.lit : style.unlit}" fill-opacity="${s.brightness.toFixed(2)}"/>`,
      ),
      '</g>',
      `<g class="echoes" fill="none" stroke-width="${((style.stroke * width) / 2400).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">`,
      ...curves.map(
        (c) =>
          `<polyline points="${c.points.map(xy).join(' ')}" stroke="rgb(${c.color})" stroke-opacity="${(style.opacity * c.brightness).toFixed(3)}"/>`,
      ),
      '</g>',
      '<g class="labels" font-weight="700">',
    ];
    for (const l of labels) {
      const he = l.size;
      const en = he * style.latinRatio;
      const gap = he / 3;
      const both = measure(l.he, style.hebrew, he) + gap + measure(l.en, style.latin, en);
      const axes = [...l.along, ...l.down].map((c) => (c * k).toFixed(4)).join(' ');
      const place = `transform="matrix(${axes} ${xy(l.at).replace(',', ' ')})" text-anchor="${l.anchor}"`;
      // Right-to-left isolate marks keep the Hebrew's punctuation with it beside the English.
      const tspans = [
        `<tspan font-family="${style.hebrew}" font-size="${he.toFixed(1)}">⁧${l.he}⁩</tspan>`,
        ...(both <= l.room
          ? [
              `<tspan font-family="${style.latin}" font-size="${en.toFixed(1)}" dx="${gap.toFixed(1)}">${l.en}</tspan>`,
            ]
          : []),
      ];
      parts.push(
        `<text ${place} fill="${l.soft ? style.inkSoft : style.ink}" fill-opacity="${l.brightness.toFixed(2)}">${tspans.join('')}</text>`,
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
const out = `${OUT}/echoes-tilt-${values.tilt}-distance-${values.distance}-rise-${rise}-lean-${lean}-${values.front}-haze-${haze}-${width}`;
writeFileSync(`${out}.svg`, `<?xml version="1.0" encoding="UTF-8"?>\n${drawn.svg}\n`);
await page.setViewportSize({ width, height: drawn.height });
await page.screenshot({ path: `${out}.png` });
await page.context().browser()?.close();
console.log(`${out}.svg\n${out}.png`);
